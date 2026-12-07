import importlib
import sys
import types

import pytest


class FakeClock:
    """Stand-in for MicroPython's time module with a controllable clock."""

    def __init__(self):
        self.now = 0

    def ticks_ms(self):
        return self.now

    def ticks_diff(self, a, b):
        return a - b


@pytest.fixture
def ev(tmp_path, monkeypatch):
    """Fresh eventlog module writing into tmp_path, with a fake clock."""
    monkeypatch.chdir(tmp_path)
    sys.modules.pop("eventlog", None)
    module = importlib.import_module("eventlog")
    clock = FakeClock()
    module.time = types.SimpleNamespace(
        ticks_ms=clock.ticks_ms, ticks_diff=clock.ticks_diff
    )
    module._start_ticks = 0  # noqa: SLF001
    module.clock = clock
    def read():
        module.flush_buffer()  # lines still waiting in RAM
        return (tmp_path / "event_log.txt").read_text()

    module.read = read
    yield module
    sys.modules.pop("eventlog", None)


def events(text):
    """The event messages in a log, without the 't+...s : ' prefix."""
    return [line.split(" : ", 1)[1] for line in text.splitlines() if " : " in line]


def test_new_run_rotates_previous_log(ev, tmp_path):
    (tmp_path / "event_log.txt").write_text("last run\n")

    ev.log_event("Drive forward")

    assert (tmp_path / "event_log_prev.txt").read_text() == "last run\n"
    assert events(ev.read()) == ["robot start", "Drive forward"]


def test_different_events_are_all_written(ev):
    for msg in ["A", "B", "C", "A"]:
        ev.log_event(msg)

    assert events(ev.read())[1:] == ["A", "B", "C", "A"]


def test_repeated_event_is_collapsed(ev):
    ev.log_event("Brake")
    for i in range(5):
        ev.clock.now += 100
        ev.log_event("Hold")
    ev.log_event("Drive")

    assert events(ev.read())[1:] == [
        "Brake",
        "Hold",
        "... repeated 4 more times",
        "Drive",
    ]
    assert "t+0.50s : ... repeated 4 more times" in ev.read()


def test_drive_and_hold_loop_is_collapsed(ev):
    """The Challenge 5 pattern: drive_forward + hold_state(0.1) in a loop."""
    for _ in range(10):
        ev.log_event("Drive forward")
        ev.log_event("Hold 0.10")
        ev.clock.now += 100
    ev.log_event("Brake")

    assert events(ev.read())[1:] == [
        "Drive forward",
        "Hold 0.10",
        "... last 2 events repeated 9 more times",
        "Brake",
    ]


def test_repeat_never_refers_to_lines_not_in_the_file(ev):
    # A,B,A,B then C: after the summary, B,C,B must not be collapsed as a
    # "last 2 events" repeat because B was not written after C.
    for msg in ["A", "B", "A", "B", "C", "B", "C", "D"]:
        ev.log_event(msg)

    assert events(ev.read())[1:] == [
        "A",
        "B",
        "... last 2 events repeated 1 more time",
        "C",
        "B",  # written: the file did not yet end with "B, C"
        "C",  # half a pair: written as a normal line, not "1 more events"
        "D",
    ]


def test_long_repeat_writes_periodic_summary(ev):
    ev.log_event("Drive")
    ev.log_event("Hold")
    for _ in range(120):  # 12 seconds of looping
        ev.clock.now += 100
        ev.log_event("Drive")
        ev.log_event("Hold")

    summaries = [e for e in events(ev.read()) if e.startswith("...")]
    assert len(summaries) == 2  # at about 5 s and 10 s


def test_log_size_is_capped(ev, tmp_path):
    for i in range(5000):
        ev.log_event("Unique event number {}".format(i))

    size = (tmp_path / "event_log.txt").stat().st_size
    assert size <= ev._MAX_LOG_BYTES  # noqa: SLF001
    assert ev.read().endswith(ev._FULL_NOTE)  # noqa: SLF001
    assert ev.read().count("LOG FULL") == 1


def test_full_log_stops_writing_to_flash(ev, tmp_path, monkeypatch):
    for i in range(5000):
        ev.log_event("Unique event number {}".format(i))

    import builtins

    opened = []
    real_open = builtins.open
    monkeypatch.setattr(
        builtins, "open", lambda *a, **k: opened.append(a) or real_open(*a, **k)
    )
    ev.log_event("one more")

    assert opened == []


def test_separator_resets_timing(ev):
    ev.clock.now = 3000
    ev.log_event("before")
    ev.log_separator()
    ev.clock.now = 3500
    ev.log_event("after")

    text = ev.read()
    assert "===== SEPARATOR =====" in text
    assert "t+0.50s : after" in text


def test_clear_log_starts_a_fresh_run(ev, tmp_path):
    ev.log_event("first")
    ev.clear_log()
    ev.log_event("second")

    assert not (tmp_path / "event_log_prev.txt").exists()
    assert events(ev.read()) == ["robot start", "second"]


def test_size_cap_counts_bytes_not_characters(ev, tmp_path):
    for i in range(5000):
        ev.log_event("Rotate left {} – speed is in the stopped range".format(i))

    assert (tmp_path / "event_log.txt").stat().st_size <= ev._MAX_LOG_BYTES  # noqa: SLF001


def test_reading_during_repeat_goes_into_the_summary(ev):
    for i in range(10):
        ev.log_event("Drive")
        ev.log_event("Hold")
        if i in (4, 7):
            ev.log_reading("distance reading: {} mm".format(900 - i))
    ev.log_event("Brake")

    assert events(ev.read())[1:] == [
        "Drive",
        "Hold",
        "... last 2 events repeated 9 more times – latest distance reading: 893 mm",
        "Brake",
    ]


def test_reading_outside_a_repeat_is_written(ev):
    ev.log_event("Brake")
    ev.log_reading("distance reading: 150 mm")

    assert events(ev.read())[1:] == ["Brake", "distance reading: 150 mm"]


def test_written_reading_is_not_part_of_a_repeat(ev):
    ev.log_event("Brake")
    ev.log_reading("distance reading: 141 mm")
    ev.log_event("Brake")
    ev.log_event("Hold 0.50")

    assert events(ev.read())[1:] == [
        "Brake",
        "distance reading: 141 mm",
        "Brake",
        "Hold 0.50",
    ]


def test_periodic_summary_counts_whole_pairs(ev):
    ev.log_event("Drive")
    ev.log_event("Hold")
    for _ in range(120):
        ev.clock.now += 50
        ev.log_event("Drive")
        ev.clock.now += 50
        ev.log_event("Hold")

    summaries = [e for e in events(ev.read()) if e.startswith("...")]
    assert summaries and all("more events" not in e for e in summaries)


def test_half_finished_pair_is_written_not_summarised(ev):
    for msg in ["Rotate", "Warning", "Rotate", "Drive"]:
        ev.log_event(msg)

    assert events(ev.read())[1:] == ["Rotate", "Warning", "Rotate", "Drive"]


def _count_opens(monkeypatch):
    import builtins

    opened = []
    real_open = builtins.open
    monkeypatch.setattr(
        builtins, "open", lambda *a, **k: opened.append(a) or real_open(*a, **k)
    )
    return opened


def test_lines_are_written_to_flash_together(ev, monkeypatch):
    ev.log_event("start")  # first event: rotates and writes straight away
    opened = _count_opens(monkeypatch)

    for i in range(10):  # 10 different commands within 0.5 s
        ev.clock.now += 50
        ev.log_event("Drive forward at speed {}".format(i))

    assert opened == []  # all still waiting in RAM
    ev.clock.now += 600  # a second after the last write
    ev.log_event("Brake")

    assert len(opened) == 1
    assert events(ev.read())[1:] == ["start"] + [
        "Drive forward at speed {}".format(i) for i in range(10)
    ] + ["Brake"]


def test_waiting_lines_are_written_once_enough_build_up(ev, monkeypatch):
    ev.log_event("start")
    opened = _count_opens(monkeypatch)

    for i in range(20):  # ~1.1 KB with no time passing
        ev.log_event("Unique event number {} with some padding text".format(i))

    assert len(opened) == 1


def test_flush_writes_waiting_lines(ev, tmp_path):
    ev.log_event("start")
    ev.log_event("Drive forward")
    assert "Drive forward" not in (tmp_path / "event_log.txt").read_text()

    ev.flush()  # the firmware calls this when main.py ends

    assert "Drive forward" in (tmp_path / "event_log.txt").read_text()
