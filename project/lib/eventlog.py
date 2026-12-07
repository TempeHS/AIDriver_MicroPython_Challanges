"""Two-file rotating event logger for AIDriver RP2040.

Logs human-readable events to ``event_log.txt``. On each new run, the
previous log is rotated to ``event_log_prev.txt`` so students can compare
their current run with the previous one. Only two files are ever kept.

Files:
    event_log.txt      - Current run (written to)
    event_log_prev.txt - Previous run (read-only reference)

Protecting the flash:
    Student programs often call drive/hold_state many times a second inside
    ``while True``. Writing every call to flash fills the Pico's small
    filesystem within minutes and the constant flash writes starve USB, so
    the robot stops responding. Two safeguards prevent this:

    * Repeats are collapsed. When the same event (or the same pair of
      events, e.g. drive_forward + hold_state) repeats, it is not written
      again. A summary line such as ``... repeated 42 more times`` is
      written when the pattern changes, and at least every
      ``_REPEAT_SUMMARY_MS`` while it continues.
    * Each log file is capped at ``_MAX_LOG_BYTES``. When the cap is reached
      a final note is written and nothing more is logged until the next run.
    * Lines are kept in RAM and written to flash together, at most once
      every ``_FLUSH_MS`` (or when ``_FLUSH_BYTES`` are waiting). Each flash
      write blocks the program (and USB) for ~60-120 ms whatever its size,
      so writing every line on its own slowed a loop of varying commands to
      ~15 commands a second. ``flush()`` (run when main.py ends) and long
      ``hold_state`` pauses write what is waiting.
"""

import time

try:
    import os
except ImportError:  # MicroPython naming
    import uos as os  # type: ignore


_LOG_PATH = "event_log.txt"
_LOG_PREV_PATH = "event_log_prev.txt"
_LOG_ENABLED = True

# Largest size of event_log.txt in bytes (about 600 lines). Both files
# together therefore use at most about 64 KB of flash.
_MAX_LOG_BYTES = 32 * 1024
_FULL_NOTE = "===== LOG FULL: later events not recorded =====\n"
# While a repeat is going on, write a summary at least this often (ms).
_REPEAT_SUMMARY_MS = 5000

# Lines waiting in RAM are written to flash after this long, or this much.
_FLUSH_MS = 1000
_FLUSH_BYTES = 1024

_start_ticks = time.ticks_ms()
_initialized = False
_bytes_written = 0  # bytes in the file, including lines still in RAM
_full = False
_pending = []  # lines not yet written to flash
_pending_bytes = 0
_last_flush_ticks = 0

# Repeat collapsing state
_recent = []  # last two events received (written or not)
_repeat_period = 0  # 0 = no repeat; 1 = same event; 2 = same pair of events
_repeat_count = 0  # events not written since the last line in the file
_repeat_last_s = 0.0  # time of the last event not written
_repeat_flush_ticks = 0  # when this repeat started or was last summarised
_lines_since_summary = 0  # events written since the last summary line
_repeat_note = None  # latest sensor reading seen during the repeat


def _reset_state():
    """Forget repeat tracking and size accounting (start of a new file)."""
    global _bytes_written, _full, _recent, _repeat_period, _repeat_count
    global _lines_since_summary, _repeat_note, _pending, _pending_bytes
    _bytes_written = 0
    _full = False
    _recent = []
    _repeat_period = 0
    _repeat_count = 0
    _lines_since_summary = 0
    _repeat_note = None
    _pending = []
    _pending_bytes = 0


def _write(text):
    """Add text to the log, respecting the size cap. Never raises.

    The text waits in RAM and is written to flash with the lines around it
    (see flush_buffer).
    """
    global _bytes_written, _full, _pending_bytes
    if _full:
        return
    size = len(text.encode())
    if _bytes_written + size > _MAX_LOG_BYTES - len(_FULL_NOTE):
        text = _FULL_NOTE
        size = len(text)
        _full = True
    _pending.append(text)
    _pending_bytes += size
    _bytes_written += size
    if (
        _full
        or _pending_bytes >= _FLUSH_BYTES
        or time.ticks_diff(time.ticks_ms(), _last_flush_ticks) >= _FLUSH_MS
    ):
        flush_buffer()


def flush_buffer():
    """Write the lines waiting in RAM to flash, in one write. Never raises."""
    global _pending, _pending_bytes, _last_flush_ticks
    _last_flush_ticks = time.ticks_ms()
    if not _pending:
        return
    text = "".join(_pending)
    _pending = []
    _pending_bytes = 0
    try:
        with open(_LOG_PATH, "a") as f:
            f.write(text)
    except Exception:
        pass


def _rotate_logs():
    """Rotate current log to previous, then start fresh.

    This runs once on first log_event() call to ensure rotation
    happens even if the module is imported but not immediately used.
    """
    global _initialized, _bytes_written
    if _initialized:
        return
    _initialized = True
    _reset_state()

    try:
        # Check if current log exists and has content
        has_current = False
        try:
            stat_result = os.stat(_LOG_PATH)
            if isinstance(stat_result, (tuple, list)) and len(stat_result) > 6:
                has_current = stat_result[6] > 0
            else:
                has_current = getattr(stat_result, "st_size", 0) > 0
        except OSError:
            # File doesn't exist
            has_current = False

        if has_current:
            # Remove old previous log if it exists
            try:
                os.remove(_LOG_PREV_PATH)
            except OSError:
                pass  # File didn't exist, that's fine

            # Rename current to previous
            try:
                os.rename(_LOG_PATH, _LOG_PREV_PATH)
            except OSError:
                # Rename failed - try copy and delete instead
                # (some filesystems don't support rename)
                try:
                    with open(_LOG_PATH, "r") as src:
                        content = src.read()
                    with open(_LOG_PREV_PATH, "w") as dst:
                        dst.write(content)
                    os.remove(_LOG_PATH)
                except Exception:
                    pass  # Give up on rotation, just overwrite

        # Start fresh log with header
        header = "===== RUN START =====\nt+0.00s : robot start\n"
        with open(_LOG_PATH, "w") as f:
            f.write(header)
        _bytes_written = len(header.encode())

    except Exception:
        # If anything fails, just continue - logging is best-effort
        pass


def _elapsed_s():
    """Return elapsed seconds (float) since logger import."""
    dt_ms = time.ticks_diff(time.ticks_ms(), _start_ticks)
    return dt_ms / 1000.0


def _flush_repeat():
    """Write a summary of events that were not written, if any.

    A pair repeat that stopped half way (an odd count) is summarised in
    whole pairs and its last, unpaired event is written as a normal line,
    so the summary never has to describe half a pair.
    """
    global _repeat_count, _repeat_flush_ticks, _repeat_note
    if _repeat_count:
        count = _repeat_count
        extra = None
        if _repeat_period == 2 and count % 2:
            count -= 1
            extra = _recent[-1]  # the last event counted, not yet written
        if count:
            if _repeat_period == 1:
                what = "repeated {} more time{}".format(count, "" if count == 1 else "s")
            else:
                what = "last 2 events repeated {} more time{}".format(
                    count // 2, "" if count == 2 else "s"
                )
            if _repeat_note:
                what += " – latest " + _repeat_note
            _write("t+{:.2f}s : ... {}\n".format(_repeat_last_s, what))
        if extra is not None:
            _write("t+{:.2f}s : {}\n".format(_repeat_last_s, extra))
    _repeat_count = 0
    _repeat_note = None
    _repeat_flush_ticks = time.ticks_ms()


def flush():
    """Write the summary of a repeat that is still going on, then save
    everything waiting in RAM to flash.

    Called when the program ends so the log shows how long the last loop
    ran for.
    """
    global _repeat_period
    if _repeat_count:
        _flush_repeat()
    _repeat_period = 0
    flush_buffer()


def log_reading(message):
    """Log a sensor reading (e.g. a distance) without breaking a repeat.

    While a repeat is being collapsed the reading is not written; the latest
    one is added to the repeat's summary line instead. Otherwise it is
    logged like any other event.
    """
    global _repeat_note, _recent, _lines_since_summary
    if not _LOG_ENABLED:
        return
    _rotate_logs()
    if _repeat_period:
        _repeat_note = str(message)
        return
    log_event(message)
    # Readings change all the time, so never treat one as part of a
    # repeating pattern: start matching afresh after it.
    _recent = []
    _lines_since_summary = 0


def clear_log():
    """Clear both log files and reset timing."""
    global _start_ticks, _initialized
    try:
        # Clear current log
        with open(_LOG_PATH, "w") as f:
            f.write("")
        # Clear previous log
        try:
            os.remove(_LOG_PREV_PATH)
        except OSError:
            pass
        _start_ticks = time.ticks_ms()
        _initialized = False  # Allow re-initialization
        _reset_state()
    except Exception:
        pass


def log_separator():
    """Write a separator and reset the logical t=0 for this run.

    Note: With two-file rotation, this is less commonly needed since
    each run starts with a fresh file. Kept for compatibility.
    """
    global _start_ticks, _recent, _repeat_period, _lines_since_summary
    if not _LOG_ENABLED:
        return
    _rotate_logs()  # Ensure initialized
    _flush_repeat()
    _recent = []
    _repeat_period = 0
    _lines_since_summary = 0
    _start_ticks = time.ticks_ms()
    _write("\n===== SEPARATOR =====\nt+0.00s : timing reset\n")
    flush_buffer()


def log_event(message):
    """Append a single-line, human-readable event to the log.

    Repeats of the previous event, or of the previous pair of events, are
    counted instead of written (see the module docstring).
    """
    global _recent, _repeat_period, _repeat_count, _repeat_last_s
    global _repeat_flush_ticks, _lines_since_summary
    if not _LOG_ENABLED:
        return

    # Rotate logs on first event of each run
    _rotate_logs()
    if _full:
        return

    message = str(message)
    t = _elapsed_s()
    recent = _recent

    if _repeat_period and recent[-_repeat_period] == message:
        # The repeat continues: count it instead of writing it.
        _repeat_count += 1
        _repeat_last_s = t
        # Summarise every few seconds, at the end of a whole repeat
        if (
            _repeat_count % _repeat_period == 0
            and time.ticks_diff(time.ticks_ms(), _repeat_flush_ticks)
            >= _REPEAT_SUMMARY_MS
        ):
            _flush_repeat()
    elif (
        not _repeat_period
        and _lines_since_summary >= 1
        and recent[-1] == message
    ):
        # Same as the line just written.
        _repeat_period = 1
        _repeat_count = 1
        _repeat_last_s = t
        _repeat_flush_ticks = time.ticks_ms()
    elif (
        not _repeat_period
        and _lines_since_summary >= 2
        and recent[0] == message
    ):
        # Same pair as the two lines just written (e.g. drive + hold_state).
        _repeat_period = 2
        _repeat_count = 1
        _repeat_last_s = t
        _repeat_flush_ticks = time.ticks_ms()
    else:
        # Something new: summarise any repeat, then write this event.
        if _repeat_period:
            _flush_repeat()
            _lines_since_summary = 0
        _repeat_period = 0
        _write("t+{:.2f}s : {}\n".format(t, message))
        _lines_since_summary += 1

    recent.append(message)
    if len(recent) > 2:
        recent.pop(0)
