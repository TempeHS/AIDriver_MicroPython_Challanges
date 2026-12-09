"""
AIDriver MicroPython Library for RP2040
A unified 2-wheel robot library with ultrasonic sensor

Converted from Arduino C++ library by Ben Jones @ Tempe High School
Original licenses maintained: GNU GPL for code, Creative Commons for content

Dependencies: machine, time modules (built into MicroPython)
"""

# Shown by the simulator's Robot toolbar when it connects
__version__ = "2026.12.07"

from machine import Pin, PWM, Timer, time_pulse_us
from time import sleep_us, sleep_ms, sleep as _sleep, ticks_ms, ticks_diff

try:
    import eventlog
except Exception:
    eventlog = None


def _speed_band(speed_value):
    """Return a human label for a motor speed using agreed classroom bands."""
    if speed_value <= 80:
        return "stopped"
    if speed_value <= 120:
        return "very slow"
    if speed_value <= 180:
        return "slow"
    if speed_value <= 220:
        return "normal"
    return "very fast"


_RAW_PWM_NOTE = "above 255 is a raw PWM value (0-65535), so that wheel will barely move"


def _describe_drive(direction, right_speed, left_speed):
    """Build an event-log sentence for forward/backward movement commands."""
    if right_speed < 0 or left_speed < 0:
        return (
            f"{direction} requested with R={right_speed}, L={left_speed} – "
            "negative speeds are not allowed (ValueError)"
        )
    if right_speed > 255 or left_speed > 255:
        return (
            f"{direction} requested with R={right_speed}, L={left_speed} – "
            "a speed " + _RAW_PWM_NOTE
        )
    max_speed = max(right_speed, left_speed)
    if max_speed <= 80:
        return (
            f"{direction} requested with R={right_speed}, L={left_speed} – "
            "speeds are in the stopped range so the robot may not move"
        )

    band = _speed_band(max_speed)
    message = f"{direction} at {band} speed" f" (R={right_speed}, L={left_speed})"

    # A faster right wheel turns the robot to the left, and vice versa
    speed_diff = right_speed - left_speed
    if abs(speed_diff) > 20:
        arc_direction = "left" if speed_diff > 0 else "right"
        message += f"; expect an arc toward the {arc_direction}"

    return message


def _describe_rotation(direction, turn_speed):
    """Build an event-log sentence for rotate commands."""
    if turn_speed < 0:
        return (
            f"Rotate {direction} requested with speed {turn_speed} – "
            "negative speeds are not allowed (ValueError)"
        )
    if turn_speed > 255:
        return (
            f"Rotate {direction} requested with speed {turn_speed} – "
            "a speed " + _RAW_PWM_NOTE.replace("that wheel", "the robot")
        )
    if turn_speed <= 80:
        return (
            f"Rotate {direction} requested with speed {turn_speed} – "
            "speed is in the stopped range so the robot may not turn"
        )

    band = _speed_band(turn_speed)
    return f"Rotate {direction} on the spot at {band} speed ({turn_speed})"


# Global debug flag for AIDriver library
DEBUG_AIDRIVER = False

# Speeds at or below this are too low for the real motors to turn
_STOPPED_SPEED_MAX = 80

# hold_state() longer than this is probably milliseconds by mistake
_HOLD_WARN_SECONDS = 30

# hold_state() at least this long saves the event log to flash while it waits
_HOLD_FLUSH_SECONDS = 0.5

# Warnings already shown this run (each is printed once, like the simulator)
_warnings_shown = set()


def _warn_once(message):
    """Print a student-facing warning once per run (always, not just in debug)."""
    if message in _warnings_shown:
        return
    _warnings_shown.add(message)
    print("[AIDriver] " + message)
    if eventlog is not None:
        try:
            eventlog.log_event("Warning: " + message)
        except Exception:
            pass


# Robots created this run, so the firmware can stop them when main.py ends
_robots = []


def _program_ended():
    """Brake every robot when the student's program stops.

    The firmware runs the frozen ``_aidriver_stop.py`` after ``main.py``
    finishes, crashes or is interrupted with Ctrl-C. Without this the motor
    PWM keeps running and the robot drives off until its battery is
    switched off.
    """
    was_moving = False
    for robot in _robots:
        try:
            if robot.motor_right.is_moving() or robot.motor_left.is_moving():
                was_moving = True
            robot.motor_right.stop()
            robot.motor_left.stop()
        except Exception:
            pass
    if was_moving:
        print("[AIDriver] Program ended: motors stopped automatically")
        if eventlog is not None:
            try:
                eventlog.log_event("Program ended; motors stopped automatically")
            except Exception:
                pass


# Onboard status LED – use GPIO 25 (Raspberry Pi Pico onboard LED).
# GPIO 13 cannot be used here because it is the left-motor direction pin.
# A timer toggles it, so it only blinks while MicroPython is running: if the
# firmware freezes, the LED stops blinking.
_STATUS_LED_PIN = 25
_STATUS_LED = None  # Set up in AIDriver.__init__()
_HEARTBEAT_TIMER = None
_HEARTBEAT_MS = 1000  # one blink a second
_STARTUP_FLASHES = 5


# Internal state for non-blocking heartbeat timing (legacy, kept for compatibility)
_last_heartbeat_ms = 0


# Distance readings are logged at most this often, unless they change a lot,
# so a sensor loop cannot flood the event log
_DISTANCE_LOG_MS = 1000
_DISTANCE_LOG_CHANGE_MM = 100

# Ultrasonic timing, tuned for the RCWL-1601 (an HC-SR04 compatible sensor
# that runs at 3.3 V, so its ECHO output is safe for the Pico without a
# divider; range 20-4500 mm), and still safe for HC-SR04s and their clones:
# - Sensors stop answering if triggered again too soon after the last ping
#   (old echoes are still bouncing around), so pings are kept this far apart.
_TRIGGER_GAP_MS = 60
# - Some clones ignore the 10 us trigger in the datasheet; 20 us works on all.
_TRIGGER_PULSE_US = 20
# - After a ping with no echo the sensor holds ECHO high for ~38 ms, and up
#   to ~200 ms on some clones. Wait this long for it before calling it stuck.
_ECHO_SETTLE_MS = 250
# - Longest echo worth waiting for: 2000 mm is ~11.6 ms there and back, plus
#   the delay before the sensor starts its pulse.
_ECHO_TIMEOUT_US = 15000
# - Cheap sensors often give one bad reading among good ones, so a reading
#   takes up to this many pings and needs two that agree (within the
#   tolerance), or uses the middle one of three.
_PING_ATTEMPTS = 3
_PING_AGREE_MM = 30
_MIN_DISTANCE_MM = 20
# - A single ping is enough when it is this close to a reading taken this
#   recently, so a loop reading a steady or slowly changing distance gets one
#   ping per reading (~60 ms faster). Big jumps are still checked twice.
_TRACK_MS = 250
_TRACK_MM = 60

# Ultrasonic sensor inline warning state
_ultrasonic_fail_count = 0
_ultrasonic_warned = None  # The warning currently being printed, if any


def _ultrasonic_warn_inline(message, log_message=None):
    """Print a warning once, then add dots for each subsequent failure.

    This approach works in all terminals including Arduino Lab which
    doesn't support carriage return for in-place updates. A different
    message (e.g. "stuck HIGH" after "No echo") starts a new line.

    log_message, if given, goes to the event log once each time this
    warning starts (not for every dot), so a failing loop can't flood it.
    """
    global _ultrasonic_fail_count, _ultrasonic_warned

    _ultrasonic_fail_count += 1

    if _ultrasonic_warned != message:
        # New warning: start it on its own line (no newline at the end)
        print()
        print("[AIDriver] " + message, end="")
        _ultrasonic_warned = message
        if log_message and eventlog is not None:
            try:
                eventlog.log_event(log_message)
            except Exception:
                pass
    else:
        # Same warning again: just add a dot
        print(".", end="")


def _ultrasonic_warn_clear():
    """End the warning line and reset the failure counter."""
    global _ultrasonic_fail_count, _ultrasonic_warned

    if _ultrasonic_warned:
        # End the line with newline
        print()  # newline

    _ultrasonic_fail_count = 0
    _ultrasonic_warned = None


def _toggle_status_led(timer):
    _STATUS_LED.toggle()


def _start_heartbeat(period_ms=_HEARTBEAT_MS):
    """Blink the onboard LED once every period_ms using a timer."""
    global _STATUS_LED, _HEARTBEAT_TIMER
    try:
        if _STATUS_LED is None:
            _STATUS_LED = Pin(_STATUS_LED_PIN, Pin.OUT)
        if _HEARTBEAT_TIMER is None:
            _HEARTBEAT_TIMER = Timer()
        _HEARTBEAT_TIMER.init(
            period=max(1, period_ms // 2),
            mode=Timer.PERIODIC,
            callback=_toggle_status_led,
        )
        _d("Heartbeat started")
    except Exception as exc:
        _d("Failed to start heartbeat:", exc)


def _startup_flash(pin):
    """Flash the LED on pin (the board's GP13 LED) 5 times, then put the
    pin back as it was.

    GP13 is the left motor direction pin. The motors are braked at this
    point, so changing it cannot move the wheel.
    """
    try:
        was = pin.value()
        for _ in range(_STARTUP_FLASHES):
            pin.on()
            sleep_ms(100)
            pin.off()
            sleep_ms(100)
        pin.value(was)
    except Exception:
        pass


def heartbeat(period_ms=_HEARTBEAT_MS):
    """Change how fast the onboard LED blinks.

    The LED blinks by itself once AIDriver is created - there is no need to
    call this from a loop.

    Args:
        period_ms: Blink period in milliseconds (default 1000)
    """
    if _HEARTBEAT_TIMER is None:
        return
    _start_heartbeat(period_ms)


def _explain_error(exc):
    """Internal helper to add student-friendly hints for common exceptions.

    This is automatically used around key AIDriver methods when DEBUG_AIDRIVER
    is True. It never changes the actual exception behaviour; it only prints
    extra guidance before the normal traceback.
    """

    if not DEBUG_AIDRIVER:
        return

    msg = str(exc)
    print("[AIDriver] Extra help for error:")

    # NameError hints – usually missing or mis-typed my_robot / AIDriver
    if isinstance(exc, NameError):
        if "my_robot" in msg:
            print(" - You are using 'my_robot' but have not created it.")
            print("   Make sure you have 'my_robot = AIDriver()' near the top.")
        elif "AIDriver" in msg:
            print(" - Python cannot find 'AIDriver'.")
            print("   Check you wrote 'from aidriver import AIDriver' exactly.")
        else:
            print(" - A name in your code does not exist.")
            print("   Check for spelling differences from the example code.")

    # AttributeError hints – often wrong method name on AIDriver
    elif isinstance(exc, AttributeError):
        if "AIDriver" in msg or "object has no attribute" in msg:
            print(" - You likely called a method that is not in AIDriver.")
            print("   Valid AIDriver methods include:")
            print("     drive_forward, drive_backward, rotate_left,")
            print("     rotate_right, brake, read_distance")
            print("   Compare your code with the challenge notes.")

    # ImportError hints – aidriver not found
    elif isinstance(exc, ImportError):
        if "aidriver" in msg:
            print(" - Python cannot import 'aidriver'.")
            print("   Ensure 'aidriver.py' is in the 'lib/' folder ")
            print("   in the Arduino MicroPython Lab workspace.")

    # ValueError hints – often wrong speed ranges, etc.
    elif isinstance(exc, ValueError):
        print(" - A value passed into a function is not acceptable.")
        print("   Check speed values are between 0 and 255,")
        print("   and that distances or times are sensible.")

    else:
        print(" -", type(exc).__name__, msg)

    print("[AIDriver] See Common Errors in the Challenge Docs menu for more examples.")


def _d(*args):
    """Internal debug logger for the AIDriver library.

    When DEBUG_AIDRIVER is True, messages are printed with an [AIDriver] prefix.
    This is intended for teachers or advanced students diagnosing issues.
    """
    if DEBUG_AIDRIVER:
        print("[AIDriver]", *args)


def hold_state(seconds):
    """Pause the robot while recording the pause in the event log.

    This is a classroom-friendly helper that replaces raw ``sleep(seconds)``.

    Example usage in ``main.py``::

        from aidriver import AIDriver, hold_state

        my_robot = AIDriver()

        my_robot.drive_forward(200, 200)
        hold_state(1)  # robot keeps doing the same thing for 1 second
        my_robot.brake()

    The helper uses the built-in time.sleep under the hood, so timing
    behaviour is the same as calling ``sleep(seconds)`` directly.
    """

    try:
        seconds_float = float(seconds)
    except (TypeError, ValueError):
        # Fall back to 0 seconds if a bad value is passed; let MicroPython
        # handle any deeper issues rather than raising here.
        seconds_float = 0

    if seconds_float < 0:
        _warn_once(
            "hold_state({}) - time can't be negative, so the robot doesn't "
            "wait".format(seconds)
        )
        seconds_float = 0
    elif seconds_float > _HOLD_WARN_SECONDS:
        _warn_once(
            "hold_state({}) waits {} seconds - hold_state uses seconds, "
            "not milliseconds".format(seconds, seconds)
        )

    if eventlog is not None:
        try:
            if seconds_float == 1:
                msg = "Robot holding state for 1 second"
            else:
                msg = "Robot holding state for {:.2f} second(s)".format(seconds_float)
            eventlog.log_event(msg)
        except Exception:
            # Never let logging break student programs.
            pass

    _d("hold_state:", seconds_float, "second(s)")

    # The robot is only waiting, so this is a good moment to save the event
    # log to flash. The time the write takes comes off the pause.
    if seconds_float >= _HOLD_FLUSH_SECONDS and eventlog is not None:
        start = ticks_ms()
        try:
            eventlog.flush_buffer()
        except Exception:
            pass
        seconds_float = max(0, seconds_float - ticks_diff(ticks_ms(), start) / 1000)

    _sleep(seconds_float)


def _led_heartbeat_ok():
    """Legacy function - the heartbeat is now automatic.

    The onboard LED blinks by itself (from a timer) once AIDriver is
    created. This function is kept for compatibility
    but does nothing.
    """
    pass


class UltrasonicSensor:
    """
    RCWL-1601 / HC-SR04 Ultrasonic Sensor class for distance measurement.

    Pings are spaced out, the trigger pulse is long and ECHO has a
    pull-down. A new distance is confirmed by a second ping so a single bad
    echo is ignored; a ping that matches the last reading is trusted alone.
    """

    # What a single ping can come back with (see _ping)
    _NO_ECHO = -1  # ECHO went high but no echo came back: nothing in range
    _NO_ANSWER = -2  # ECHO never went high: the sensor did not respond
    _STUCK = -3  # ECHO was still high before we triggered
    _OS_ERROR = -4

    def __init__(self, trig_pin, echo_pin):
        """
        Initialize ultrasonic sensor.

        Args:
            trig_pin: GPIO pin for trigger signal.
            echo_pin: GPIO pin for echo signal.
        """
        self._trig_id = trig_pin  # kept for the swapped-wires check
        self._echo_id = echo_pin
        self.trig_pin = Pin(trig_pin, Pin.OUT)
        # Pull-down so a weak or floating ECHO line reads LOW, not noise
        self.echo_pin = Pin(echo_pin, Pin.IN, Pin.PULL_DOWN)
        self.trig_pin.off()

        # Sensor configuration
        self.max_distance_mm = 2000  # Max sensor range in mm
        self.timeout_us = _ECHO_TIMEOUT_US

        self._last_ping_ms = None  # when the last trigger was sent
        self._last_good_mm = None  # the last distance returned, and when
        self._last_good_ms = 0
        self._last_logged_mm = None
        self._last_logged_ms = 0
        self._last_error = None

    def _ping(self):
        """Send one trigger pulse and return the echo length in microseconds,
        or one of the negative _NO_ECHO/_NO_ANSWER/_STUCK/_OS_ERROR codes."""
        # Leave a gap since the last ping, or the sensor may not answer
        if self._last_ping_ms is not None:
            wait = _TRIGGER_GAP_MS - ticks_diff(ticks_ms(), self._last_ping_ms)
            if wait > 0:
                sleep_ms(wait)

        # ECHO must be LOW before triggering. It is still HIGH for a while
        # after a ping that got no echo (a long while on some clones).
        if self.echo_pin.value() != 0:
            start = ticks_ms()
            while (
                self.echo_pin.value() != 0
                and ticks_diff(ticks_ms(), start) < _ECHO_SETTLE_MS
            ):
                sleep_us(200)
            if self.echo_pin.value() != 0:
                return self._STUCK

        self.trig_pin.off()
        sleep_us(5)
        self.trig_pin.on()
        sleep_us(_TRIGGER_PULSE_US)
        self.trig_pin.off()
        self._last_ping_ms = ticks_ms()

        try:
            # -1: ECHO stayed high past the timeout (no echo came back)
            # -2: ECHO never went high (the sensor did not answer)
            return time_pulse_us(self.echo_pin, 1, self.timeout_us)
        except OSError as exc:
            self._last_error = exc
            return self._OS_ERROR

    def _wires_swapped(self):
        """Send one ping with TRIG and ECHO the other way round and return
        True if the sensor answers, meaning the two wires are swapped.

        Only called after the sensor gave no answer at all, so its ECHO
        output (if wired as expected) is LOW like the trigger we start with,
        and it is only driven against for the 20 us trigger pulse."""
        if self._last_ping_ms is not None:
            wait = _TRIGGER_GAP_MS - ticks_diff(ticks_ms(), self._last_ping_ms)
            if wait > 0:
                sleep_ms(wait)
        trig, echo = self.echo_pin, self.trig_pin
        try:
            echo.init(Pin.IN, Pin.PULL_DOWN)
            trig.init(Pin.OUT, value=0)
            sleep_us(5)
            if echo.value() != 0:
                return False  # can't tell: the line is already high
            trig.on()
            sleep_us(_TRIGGER_PULSE_US)
            trig.off()
            self._last_ping_ms = ticks_ms()
            # A pulse, even one too long to time (-1), means it answered
            return time_pulse_us(echo, 1, self.timeout_us) != self._NO_ANSWER
        except OSError:
            return False
        finally:
            # Put both pins back as they were
            self.echo_pin.init(Pin.IN, Pin.PULL_DOWN)
            self.trig_pin.init(Pin.OUT, value=0)

    def read_distance_mm(self):
        """
        Read distance from the sensor and return it in millimeters.

        Returns:
            int: Distance in millimeters, or -1 if the reading is out of range or fails.
        """
        good = []  # distances from pings that gave a sensible answer
        failure = None  # the last thing that went wrong
        out_of_range_mm = None
        misses = 0  # pings in a row that heard nothing (or only far away)

        for _ in range(_PING_ATTEMPTS):
            duration = self._ping()

            if duration in (self._STUCK, self._OS_ERROR):
                # A real fault: pinging again won't help
                failure = duration
                break

            if duration == self._NO_ECHO:
                distance_mm = None
            elif duration < 0:
                failure = duration  # no answer: often a one-off, try again
                continue
            else:
                # Sound speed: 343.2 m/s = 0.3432 mm/us; the echo goes there
                # and back, so distance = time * 0.3432 / 2 = time * 100 // 582
                distance_mm = duration * 100 // 582

            if distance_mm is None or distance_mm > self.max_distance_mm:
                # Heard nothing, or only something far away. Cheap sensors
                # often miss the echo from a nearby object, so try again;
                # two misses in a row means nothing really is in range.
                if distance_mm is None:
                    failure = self._NO_ECHO
                else:
                    failure, out_of_range_mm = "range", distance_mm
                misses += 1
                if misses >= 2 and not good:
                    break
                continue
            misses = 0

            if distance_mm < _MIN_DISTANCE_MM:
                # Too close, or a stray echo: try again
                failure, out_of_range_mm = "range", distance_mm
                continue

            good.append(distance_mm)
            if len(good) == 1 and self._matches_last_reading(distance_mm):
                break  # carries on from the last reading: trust it
            if len(good) == 2 and abs(good[0] - good[1]) <= _PING_AGREE_MM:
                break  # two pings agree: no need for a third

        if good:
            good.sort()
            if len(good) == 2:
                result = (good[0] + good[1]) // 2
            else:
                result = good[len(good) // 2]  # median: ignores one bad ping
            result = int(result)
            self._last_good_mm = result
            self._last_good_ms = ticks_ms()
            _ultrasonic_warn_clear()
            self._log_reading(result)
            return result

        self._last_good_mm = None  # next good reading must be confirmed

        if failure == self._STUCK:
            _ultrasonic_warn_inline(
                "Echo pin stuck HIGH – check wiring, see Common Errors in Challenge Docs",
                "ultrasonic echo pin stuck high",
            )
        elif failure == self._NO_ECHO:
            _ultrasonic_warn_inline(
                "No echo – nothing in range?", "ultrasonic: no echo (nothing in range)"
            )
        elif failure == self._OS_ERROR:
            _ultrasonic_warn_inline(
                "OSError – check pins & power, see Common Errors in Challenge Docs",
                "ultrasonic OSError: {}".format(self._last_error),
            )
        elif failure == "range":
            _ultrasonic_warn_inline(
                "Out of range ({}mm)".format(int(out_of_range_mm)),
                "ultrasonic out of range: {} mm".format(int(out_of_range_mm)),
            )
        elif failure == self._NO_ANSWER and self._wires_swapped():
            _ultrasonic_warn_inline(
                "TRIG and ECHO wires swapped – swap Pin {} & {}".format(
                    self._trig_id, self._echo_id
                ),
                "ultrasonic TRIG/ECHO wires swapped (GP{}/GP{})".format(
                    self._trig_id, self._echo_id
                ),
            )
        else:
            _ultrasonic_warn_inline(
                "Sensor not answering – check wiring & power, see Common Errors in Challenge Docs",
                "ultrasonic: no answer (check wiring and power)",
            )
        return -1

    def _matches_last_reading(self, distance_mm):
        """True if distance_mm is close to a reading returned very recently."""
        return (
            self._last_good_mm is not None
            and ticks_diff(ticks_ms(), self._last_good_ms) <= _TRACK_MS
            and abs(distance_mm - self._last_good_mm) <= _TRACK_MM
        )

    def _log_reading(self, result):
        """Log a good reading, at most once a second or on a big change, so a
        sensor loop cannot flood the log."""
        if eventlog is None:
            return
        now = ticks_ms()
        if (
            self._last_logged_mm is None
            or ticks_diff(now, self._last_logged_ms) >= _DISTANCE_LOG_MS
            or abs(result - self._last_logged_mm) >= _DISTANCE_LOG_CHANGE_MM
        ):
            self._last_logged_mm = result
            self._last_logged_ms = now
            try:
                # log_reading keeps a drive/hold repeat collapsed
                log = getattr(eventlog, "log_reading", eventlog.log_event)
                log("distance reading: {} mm".format(result))
            except Exception:
                pass


class L298N:
    """
    L298N Motor Driver class for controlling a single motor
    """

    # Direction constants
    FORWARD = 0
    BACKWARD = 1
    STOP = -1

    def __init__(self, pin_enable, pin_direction, pin_brake):
        """
        Initialize L298N motor controller

        Args:
            pin_enable: PWM pin for speed control (0-65535)
            pin_direction: Digital pin for direction control
            pin_brake: Digital pin for brake control
        """
        self._pin_enable = PWM(Pin(pin_enable))
        self._pin_enable.freq(1000)  # 1kHz PWM frequency
        self._pin_direction = Pin(pin_direction, Pin.OUT)
        self._pin_brake = Pin(pin_brake, Pin.OUT)

        self._pwm_val = 65535  # Max speed (16-bit PWM)
        self._speed = 255  # Speed as requested by the caller
        self._is_moving = False
        self._can_move = True
        self._direction = self.STOP

        # Initialize pins to stopped state
        self.stop()

    def set_speed(self, speed):
        """
        Set motor speed

        Args:
            speed: Speed value 0-255 (Arduino compatible) or 0-65535 (full RP2040 range)

        Raises:
            ValueError: If speed is negative (duty_u16 does not range-check it).
        """
        if speed < 0:
            raise ValueError("Speed must be between 0 and 255, got {}".format(speed))
        # Same warnings as the simulator (aidriver-stub.js toMotorSpeed)
        if speed > 255:
            _warn_once(
                "Speed {} is above 255 - the real robot treats it as a raw PWM "
                "value (0-65535), so it will barely move".format(speed)
            )
        elif 0 < speed <= _STOPPED_SPEED_MAX:
            _warn_once(
                "Speed {} is in the stopped range (0-{}) - the real robot may "
                "not move".format(speed, _STOPPED_SPEED_MAX)
            )
        # Convert Arduino 0-255 range to RP2040 0-65535 range if needed
        if speed <= 255:
            self._pwm_val = int(speed * 257)  # 257 = 65535/255
        else:
            self._pwm_val = int(min(speed, 65535))
        self._speed = speed

        _d("L298N set_speed: raw=", speed, "pwm=", self._pwm_val)

    def get_speed(self):
        """
        Get current motor speed

        Returns:
            Current speed as passed to set_speed (0 if stopped)
        """
        return self._speed if self._is_moving else 0

    def forward(self):
        """Move motor forward"""
        self._pin_brake.off()
        self._pin_direction.on()
        self._pin_enable.duty_u16(self._pwm_val)
        self._direction = self.FORWARD
        self._is_moving = True
        _d("L298N forward: pwm=", self._pwm_val)

    def backward(self):
        """Move motor backward"""
        self._pin_brake.off()
        self._pin_direction.off()
        self._pin_enable.duty_u16(self._pwm_val)
        self._direction = self.BACKWARD
        self._is_moving = True
        _d("L298N backward: pwm=", self._pwm_val)

    def stop(self):
        """Stop motor with brake"""
        self._pin_direction.on()
        self._pin_brake.on()
        self._pin_enable.duty_u16(65535)  # Short motor terminals for brake
        self._direction = self.STOP
        self._is_moving = False
        _d("L298N stop (brake engaged)")

    def is_moving(self):
        """Check if motor is currently moving"""
        return self._is_moving

    def get_direction(self):
        """Get current direction"""
        return self._direction


class AIDriver:
    """
    Unified robot driver class with L298NH motor control and SR-HC04 ultrasonic sensor
    The L298NH requires L298N channels to be called simultaneously.
    """

    def __init__(
        self,
        right_speed_pin=3,  # GP3 (PWM capable)
        left_speed_pin=11,  # GP11 (PWM capable)
        right_dir_pin=12,  # GP12
        right_brake_pin=9,  # GP9
        left_dir_pin=13,  # GP13
        left_brake_pin=8,  # GP8
        trig_pin=6,  # GP6
        echo_pin=7,  # GP7
    ):
        """Initialize RP2040 based AIDriver differential drive robot.

        Args:
            right_speed_pin: PWM pin for right motor speed (default GP3)
            left_speed_pin: PWM pin for left motor speed (default GP11)
            right_dir_pin: Digital pin for right motor direction (default GP12)
            right_brake_pin: Digital pin for right motor brake (default GP9)
            left_dir_pin: Digital pin for left motor direction (default GP13)
            left_brake_pin: Digital pin for left motor brake (default GP8)
            trig_pin: Ultrasonic sensor trigger pin (default GP6)
            echo_pin: Ultrasonic sensor echo pin (default GP7)
        """

        # Library-side preflight: log pin config and attempt a quick sensor ping
        _d(
            "Initialising AIDriver with pins:",
            "R_EN=",
            right_speed_pin,
            "L_EN=",
            left_speed_pin,
            "R_DIR=",
            right_dir_pin,
            "R_BRK=",
            right_brake_pin,
            "L_DIR=",
            left_dir_pin,
            "L_BRK=",
            left_brake_pin,
            "TRIG=",
            trig_pin,
            "ECHO=",
            echo_pin,
        )

        # Initialize motor controllers
        self.motor_right = L298N(right_speed_pin, right_dir_pin, right_brake_pin)
        self.motor_left = L298N(left_speed_pin, left_dir_pin, left_brake_pin)

        # Initialize ultrasonic sensor
        self.ultrasonic = UltrasonicSensor(trig_pin, echo_pin)

        # Hardware sanity ping, only in debug mode. It used to run always and
        # its sensor warning (printed without a newline) was glued onto the
        # student's next print.
        if DEBUG_AIDRIVER:
            try:
                d = self.ultrasonic.read_distance_mm()
                _ultrasonic_warn_clear()  # end any warning line
                if d == -1:
                    _d(
                        "Ultrasonic preflight: reading -1. Check wiring, aim at object 2–200cm.",
                        "See Common Errors in the Challenge Docs menu.",
                    )
            except Exception as exc:
                _d(
                    "Ultrasonic preflight error:",
                    type(exc).__name__,
                    str(exc),
                    "– check TRIG/ECHO pins and sensor power. See Common Errors in the Challenge Docs menu.",
                )

        _d("AIDriver initialized - debug logging active")

        # Let the firmware brake this robot when main.py ends
        _robots.append(self)

        # Blink the onboard LED; it stops if the firmware freezes
        _start_heartbeat()

        # 5 flashes on the GP13 LED = the robot is set up and ready
        _startup_flash(self.motor_left._pin_direction)

    def read_distance(self):
        """
        Read distance from ultrasonic sensor.

        Returns:
            Distance in millimeters, or -1 if invalid reading.
        """
        distance_mm = self.ultrasonic.read_distance_mm()
        if distance_mm == -1:
            # Don't print debug here - inline warning handles user feedback
            return -1
        _d("read_distance:", distance_mm, "mm")
        return int(distance_mm)

    def brake(self):
        """Stop both motors"""
        _d("AIDriver.brake()")
        if eventlog is not None:
            try:
                eventlog.log_event("Brake applied; motors stopping")
            except Exception:
                pass
        try:
            self.motor_right.stop()
            self.motor_left.stop()
        except Exception as exc:
            _explain_error(exc)
            raise

    def service(self):
        """Run background housekeeping tasks for the robot.

        Currently this just restarts the onboard LED heartbeat when
        ``self._heartbeat_enabled`` is True. It is
        safe to call frequently from a main loop and is optional for
        simple student programs.
        """

        if not getattr(self, "_heartbeat_enabled", False):
            return

        try:
            heartbeat()
        except Exception as exc:
            _explain_error(exc)

    def drive_forward(self, right_wheel_speed, left_wheel_speed):
        """
        Drive robot forward

        Args:
            right_wheel_speed: Speed for right wheel (0-255)
            left_wheel_speed: Speed for left wheel (0-255)
        """
        _d("AIDriver.drive_forward: R=", right_wheel_speed, "L=", left_wheel_speed)
        if eventlog is not None:
            try:
                eventlog.log_event(
                    _describe_drive(
                        "Drive forward", right_wheel_speed, left_wheel_speed
                    )
                )
            except Exception:
                pass
        try:
            self.motor_right.set_speed(right_wheel_speed)
            self.motor_left.set_speed(left_wheel_speed)
            self.motor_right.backward()
            self.motor_left.forward()
        except Exception as exc:
            _explain_error(exc)
            raise

    def drive_backward(self, right_wheel_speed, left_wheel_speed):
        """
        Drive robot backward

        Args:
            right_wheel_speed: Speed for right wheel (0-255)
            left_wheel_speed: Speed for left wheel (0-255)
        """
        _d("AIDriver.drive_backward: R=", right_wheel_speed, "L=", left_wheel_speed)
        if eventlog is not None:
            try:
                eventlog.log_event(
                    _describe_drive(
                        "Drive backward", right_wheel_speed, left_wheel_speed
                    )
                )
            except Exception:
                pass
        try:
            self.motor_right.set_speed(right_wheel_speed)
            self.motor_left.set_speed(left_wheel_speed)
            self.motor_right.forward()
            self.motor_left.backward()
        except Exception as exc:
            _explain_error(exc)
            raise

    def rotate_right(self, turn_speed):
        """
        Rotate robot right (clockwise)

        Args:
            turn_speed: Speed for rotation (0-255)
        """
        _d("AIDriver.rotate_right: speed=", turn_speed)
        if eventlog is not None:
            try:
                eventlog.log_event(_describe_rotation("right", turn_speed))
            except Exception:
                pass
        try:
            self.motor_right.set_speed(turn_speed)
            self.motor_left.set_speed(turn_speed)
            self.motor_right.forward()
            self.motor_left.forward()
        except Exception as exc:
            _explain_error(exc)
            raise

    def rotate_left(self, turn_speed):
        """
        Rotate robot left (counter-clockwise)

        Args:
            turn_speed: Speed for rotation (0-255)
        """
        _d("AIDriver.rotate_left: speed=", turn_speed)
        if eventlog is not None:
            try:
                eventlog.log_event(_describe_rotation("left", turn_speed))
            except Exception:
                pass
        try:
            self.motor_right.set_speed(turn_speed)
            self.motor_left.set_speed(turn_speed)
            self.motor_right.backward()
            self.motor_left.backward()
        except Exception as exc:
            _explain_error(exc)
            raise

    def set_motor_speeds(self, right_speed, left_speed):
        """
        Set individual motor speeds without changing direction

        Args:
            right_speed: Speed for right motor (0-255)
            left_speed: Speed for left motor (0-255)
        """
        _d("AIDriver.set_motor_speeds: R=", right_speed, "L=", left_speed)
        try:
            self.motor_right.set_speed(right_speed)
            self.motor_left.set_speed(left_speed)
        except Exception as exc:
            _explain_error(exc)
            raise

    def get_motor_speeds(self):
        """
        Get current motor speeds

        Returns:
            Tuple of (right_speed, left_speed)
        """
        speeds = (self.motor_right.get_speed(), self.motor_left.get_speed())
        _d("AIDriver.get_motor_speeds:", speeds)
        return speeds

    def is_moving(self):
        """
        Check if robot is moving

        Returns:
            True if either motor is moving
        """
        moving = self.motor_right.is_moving() or self.motor_left.is_moving()
        _d("AIDriver.is_moving:", moving)
        return moving
