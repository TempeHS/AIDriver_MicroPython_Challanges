import importlib
import sys

import pytest


def load_aidriver():
    if "aidriver" not in sys.modules:
        importlib.import_module("aidriver")
    return sys.modules["aidriver"]


def _make_robot(monkeypatch):
    module = load_aidriver()
    messages = []

    class DummyEventLog:
        def log_event(self, message):
            messages.append(message)

    monkeypatch.setattr(module, "eventlog", DummyEventLog())
    return module, module.AIDriver(), messages


def test_drive_forward_low_speed_logs_warning(monkeypatch):
    _module, robot, messages = _make_robot(monkeypatch)
    robot.drive_forward(0, 0)

    assert messages
    assert any("stopped" in msg for msg in messages)


def test_drive_forward_arc_message(monkeypatch):
    _module, robot, messages = _make_robot(monkeypatch)
    robot.drive_forward(200, 150)

    assert any("arc toward the left" in msg for msg in messages)


def test_drive_forward_speed_band(monkeypatch):
    _module, robot, messages = _make_robot(monkeypatch)
    robot.drive_forward(230, 230)

    assert any("very fast" in msg for msg in messages)


def test_rotate_left_low_speed(monkeypatch):
    _module, robot, messages = _make_robot(monkeypatch)
    robot.rotate_left(50)

    assert any("may not turn" in msg for msg in messages)


def test_rotate_right_normal_speed(monkeypatch):
    _module, robot, messages = _make_robot(monkeypatch)
    robot.rotate_right(200)

    assert any("on the spot" in msg for msg in messages)


def test_negative_speed_raises_value_error(monkeypatch):
    _module, robot, _messages = _make_robot(monkeypatch)

    with pytest.raises(ValueError, match="between 0 and 255"):
        robot.drive_forward(-10, 100)


def test_get_motor_speeds_returns_requested_speeds(monkeypatch):
    _module, robot, _messages = _make_robot(monkeypatch)
    robot.drive_forward(200, 150)

    assert robot.get_motor_speeds() == (200, 150)
    assert robot.motor_right._pwm_val == 200 * 257

    robot.brake()
    assert robot.get_motor_speeds() == (0, 0)


# --- Fresh module per test, fake clock and sensor -------------------------

import types
from pathlib import Path


@pytest.fixture
def fresh(monkeypatch):
    """Reload aidriver with a fake clock, a recording event log and a sensor
    whose echo pulse length is controlled by the test."""
    sys.modules.pop("aidriver", None)
    module = importlib.import_module("aidriver")
    clock = {"ms": 0}
    log = []
    module.ticks_ms = lambda: clock["ms"]
    module.ticks_diff = lambda a, b: a - b
    module.sleep_us = lambda us: clock.__setitem__("ms", clock["ms"] + us / 1000)
    module.sleep_ms = lambda ms: clock.__setitem__("ms", clock["ms"] + ms)
    slept = []
    module._sleep = slept.append
    module.eventlog = types.SimpleNamespace(log_event=log.append, flush=lambda: None)
    sensor = {"mm": 500}
    module.time_pulse_us = lambda pin, level, timeout: int(sensor["mm"] * 5.82)
    robot = module.AIDriver()
    robot.ultrasonic.echo_pin.value(0)
    robot.read_distance()  # a normal reading, as on a working robot
    log.clear()
    yield types.SimpleNamespace(
        m=module, robot=robot, log=log, clock=clock, sensor=sensor, slept=slept
    )
    sys.modules.pop("aidriver", None)


def test_program_ended_brakes_a_moving_robot(fresh, capsys):
    fresh.robot.drive_forward(200, 200)

    fresh.m._program_ended()

    assert not fresh.robot.is_moving()
    assert fresh.robot.motor_left._pin_brake.value() == 1
    assert "motors stopped automatically" in capsys.readouterr().out
    assert "Program ended; motors stopped automatically" in fresh.log


def test_program_ended_is_quiet_when_robot_already_stopped(fresh, capsys):
    fresh.robot.drive_forward(200, 200)
    fresh.robot.brake()
    capsys.readouterr()

    fresh.m._program_ended()

    assert "stopped automatically" not in capsys.readouterr().out


def test_stop_hook_calls_aidriver_and_flushes_log(monkeypatch):
    calls = []
    monkeypatch.setitem(
        sys.modules, "aidriver", types.SimpleNamespace(_program_ended=lambda: calls.append("stop"))
    )
    monkeypatch.setitem(
        sys.modules, "eventlog", types.SimpleNamespace(flush=lambda: calls.append("flush"))
    )
    hook = Path(__file__).resolve().parents[1] / "lib" / "_aidriver_stop.py"
    namespace = {}

    exec(compile(hook.read_text(), "_aidriver_stop.py", "exec"), namespace)

    assert calls == ["stop", "flush"]
    assert "sys" not in namespace and "_m" not in namespace


def test_stop_hook_does_nothing_when_robot_never_used(monkeypatch):
    monkeypatch.delitem(sys.modules, "aidriver", raising=False)
    monkeypatch.delitem(sys.modules, "eventlog", raising=False)
    hook = Path(__file__).resolve().parents[1] / "lib" / "_aidriver_stop.py"

    exec(compile(hook.read_text(), "_aidriver_stop.py", "exec"), {})


def test_distance_readings_are_logged_at_most_once_a_second(fresh):
    start = fresh.clock["ms"]
    for i in range(30):  # readings 100 ms apart, 10 mm apart
        fresh.sensor["mm"] = 1000 - i * 10
        assert fresh.robot.read_distance() > 0
        fresh.clock["ms"] += 100

    seconds = (fresh.clock["ms"] - start) / 1000
    readings = [m for m in fresh.log if m.startswith("distance reading")]
    assert seconds - 1 <= len(readings) <= seconds + 1


def test_big_distance_change_is_logged_straight_away(fresh):
    fresh.clock["ms"] += 100
    fresh.robot.read_distance()  # 500 mm again: too soon to log
    fresh.clock["ms"] += 100
    fresh.sensor["mm"] = 300
    fresh.robot.read_distance()  # 200 mm change: logged at once

    readings = [m for m in fresh.log if m.startswith("distance reading")]
    assert readings == ["distance reading: 300 mm"]


def test_speed_above_255_warns_once_and_log_says_barely_moves(fresh, capsys):
    fresh.robot.drive_forward(300, 300)
    fresh.robot.drive_forward(300, 300)

    out = capsys.readouterr().out
    assert out.count("Speed 300 is above 255") == 1
    assert not any("very fast" in m for m in fresh.log)
    assert any("barely move" in m for m in fresh.log)


def test_low_speed_warns_once(fresh, capsys):
    fresh.robot.rotate_left(29)
    fresh.robot.rotate_left(29)

    assert capsys.readouterr().out.count("Speed 29 is in the stopped range") == 1


def test_zero_speed_does_not_warn(fresh, capsys):
    fresh.robot.drive_forward(0, 0)

    assert "Speed 0" not in capsys.readouterr().out


def test_clone_long_echo_from_last_reading_is_waited_for(fresh, capsys):
    pin = fresh.robot.ultrasonic.echo_pin
    pin.value(1)
    real_value = pin.value
    ends = fresh.clock["ms"] + 200  # a clone holding ECHO high for 200 ms

    def value(val=None):
        if val is None and fresh.clock["ms"] >= ends:
            pin._value = 0
        return real_value(val)

    pin.value = value

    assert fresh.robot.read_distance() == 500
    assert "stuck" not in capsys.readouterr().out


def test_echo_stuck_high_is_reported_and_logged_once(fresh, capsys):
    fresh.robot.ultrasonic.echo_pin.value(1)

    for _ in range(5):
        assert fresh.robot.read_distance() == -1

    assert "Echo pin stuck HIGH – check wiring, see Common Errors in Challenge Docs" in capsys.readouterr().out
    assert fresh.log.count("ultrasonic echo pin stuck high") == 1


def test_echo_pin_has_pull_down(fresh):
    pin = fresh.robot.ultrasonic.echo_pin
    assert pin.pull == fresh.m.Pin.PULL_DOWN


def test_pings_are_spaced_out(fresh):
    times = []

    def pulse(pin, level, timeout):
        times.append(fresh.clock["ms"])
        return int(fresh.sensor["mm"] * 5.82)

    fresh.m.time_pulse_us = pulse
    fresh.clock["ms"] += 1000
    fresh.robot.read_distance()  # a new reading: two pings
    fresh.robot.read_distance()  # straight away, as in a tight loop

    assert len(times) >= 3
    gaps = [b - a for a, b in zip(times, times[1:])]
    assert min(gaps) >= fresh.m._TRIGGER_GAP_MS


def _pulses(fresh, values_mm, fresh_reading=True):
    """Make the sensor answer with these distances (or raw codes) in turn.

    Unless fresh_reading is False, the next reading comes long after the
    last one, so it can't be trusted on a single ping."""
    if fresh_reading:
        fresh.clock["ms"] += 1000
    queue = list(values_mm)
    calls = []

    def pulse(pin, level, timeout):
        value = queue.pop(0)
        calls.append(value)
        return value if value < 0 else int(value * 5.82)

    fresh.m.time_pulse_us = pulse
    return calls


def test_one_bad_ping_is_ignored(fresh, capsys):
    calls = _pulses(fresh, [500, 900, 505])  # a stray echo in the middle

    assert abs(fresh.robot.read_distance() - 505) <= 1  # the median
    assert len(calls) == 3
    assert "[AIDriver]" not in capsys.readouterr().out


def test_two_agreeing_pings_are_enough(fresh):
    calls = _pulses(fresh, [500, 510, 999])

    assert abs(fresh.robot.read_distance() - 505) <= 1
    assert len(calls) == 2


def test_sensor_that_misses_one_ping_still_reads(fresh, capsys):
    _pulses(fresh, [-2, 500, 500])

    assert fresh.robot.read_distance() == 500
    assert "[AIDriver]" not in capsys.readouterr().out


def test_ping_matching_last_reading_is_trusted_alone(fresh):
    calls = _pulses(fresh, [520, 999], fresh_reading=False)  # 500 mm just now

    assert abs(fresh.robot.read_distance() - 520) <= 1
    assert len(calls) == 1


def test_big_jump_from_last_reading_is_confirmed(fresh):
    calls = _pulses(fresh, [900, 500, 500], fresh_reading=False)  # 500 mm just now

    assert fresh.robot.read_distance() == 500  # the 900 was a stray echo
    assert len(calls) == 3


def test_old_reading_is_not_trusted(fresh):
    calls = _pulses(fresh, [500, 500])  # last reading was a second ago

    assert fresh.robot.read_distance() == 500
    assert len(calls) == 2


def test_failed_reading_means_next_one_is_confirmed(fresh):
    calls = _pulses(fresh, [-1, -1, 500, 500], fresh_reading=False)
    assert fresh.robot.read_distance() == -1

    fresh.clock["ms"] += 10  # straight after the failure
    assert fresh.robot.read_distance() == 500
    assert len(calls) == 4  # the 500 was checked with a second ping


def test_too_close_glitch_is_retried(fresh):
    _pulses(fresh, [5, 400, 400])

    assert fresh.robot.read_distance() == 400


def test_hold_state_negative_does_not_wait_and_warns(fresh, capsys):
    fresh.m.hold_state(-2)

    assert fresh.slept == [0]
    assert "can't be negative" in capsys.readouterr().out


def test_hold_state_milliseconds_mistake_warns_once(fresh, capsys):
    fresh.m.hold_state(1000)
    fresh.m.hold_state(1000)

    assert fresh.slept == [1000.0, 1000.0]
    assert capsys.readouterr().out.count("not milliseconds") == 1


def test_hold_state_normal_values_do_not_warn(fresh, capsys):
    fresh.m.hold_state(0.1)
    fresh.m.hold_state(30)

    assert "[AIDriver] hold_state" not in capsys.readouterr().out


def test_heartbeat_blinks_the_led_from_a_timer(fresh):
    fresh.m._start_heartbeat()
    timer = fresh.m._HEARTBEAT_TIMER
    led = fresh.m._STATUS_LED

    assert led.id == 25
    assert timer.period == 500  # toggle twice a second = 1 Hz blink
    before = led.value()
    timer.callback(timer)
    assert led.value() != before

    fresh.m.heartbeat(200)
    assert timer.period == 100


def test_long_echo_means_nothing_in_range_not_wiring(fresh, capsys):
    calls = _pulses(fresh, [-1, -1, -1])  # echo longer than timeout

    assert fresh.robot.read_distance() == -1
    out = capsys.readouterr().out
    assert "No echo – nothing in range?" in out
    assert "wiring" not in out
    assert len(calls) == 2  # checked once more, then given up


def test_missed_echo_from_nearby_object_is_retried(fresh, capsys):
    _pulses(fresh, [-1, 520, 515])  # cheap sensor misses the first echo

    assert abs(fresh.robot.read_distance() - 517) <= 1
    assert "[AIDriver]" not in capsys.readouterr().out


def test_far_echo_past_the_object_is_retried(fresh):
    _pulses(fresh, [2400, 600, 600])  # first ping heard the wall behind

    assert fresh.robot.read_distance() == 600


def test_sensor_that_never_answers_is_a_wiring_error(fresh, capsys):
    fresh.m.time_pulse_us = lambda pin, level, timeout: -2  # echo never went high

    assert fresh.robot.read_distance() == -1
    out = capsys.readouterr().out
    assert "Sensor not answering – check wiring & power, see Common Errors in Challenge Docs" in out
    assert "swapped" not in out
    assert fresh.log.count("ultrasonic: no answer (check wiring and power)") == 1


def _swapped_sensor(fresh):
    """A working sensor with its TRIG wire on GP7 and ECHO wire on GP6: it
    only answers when triggered on GP7 and timed on GP6."""
    us = fresh.robot.ultrasonic
    triggered = []
    real_on = us.echo_pin.on

    def on():
        if us.echo_pin.mode == fresh.m.Pin.OUT:
            triggered.append(True)
        real_on()

    us.echo_pin.on = on
    calls = []

    def pulse(pin, level, timeout):
        calls.append(pin.id)
        if pin is us.trig_pin and triggered:
            return int(500 * 5.82)
        return -2

    fresh.m.time_pulse_us = pulse
    return calls


def test_swapped_trig_and_echo_wires_are_reported(fresh, capsys):
    calls = _swapped_sensor(fresh)

    assert fresh.robot.read_distance() == -1
    out = capsys.readouterr().out
    assert "TRIG and ECHO wires swapped – swap Pin 6 & 7" in out
    assert "ultrasonic TRIG/ECHO wires swapped (GP6/GP7)" in fresh.log
    assert calls == [7, 7, 7, 6]  # three normal pings, then one swapped


def test_swapped_check_puts_the_pins_back(fresh):
    _swapped_sensor(fresh)
    fresh.robot.read_distance()

    us = fresh.robot.ultrasonic
    assert us.trig_pin.mode == fresh.m.Pin.OUT
    assert us.trig_pin.value() == 0
    assert us.echo_pin.mode == fresh.m.Pin.IN
    assert us.echo_pin.pull == fresh.m.Pin.PULL_DOWN


def test_swapped_check_waits_between_pings(fresh):
    times = []

    def pulse(pin, level, timeout):
        times.append(fresh.clock["ms"])
        return -2

    fresh.m.time_pulse_us = pulse
    fresh.robot.read_distance()

    gaps = [b - a for a, b in zip(times, times[1:])]
    assert len(times) == 4
    assert min(gaps) >= fresh.m._TRIGGER_GAP_MS


def test_swapped_check_is_not_run_for_other_faults(fresh, capsys):
    calls = _pulses(fresh, [-1, -1, -1])  # nothing in range

    fresh.robot.read_distance()

    assert len(calls) == 2
    assert "swapped" not in capsys.readouterr().out


def test_negative_speed_log_does_not_describe_a_drive(fresh):
    with pytest.raises(ValueError):
        fresh.robot.drive_forward(-50, 200)

    assert fresh.log[-1].endswith("negative speeds are not allowed (ValueError)")


def test_creating_a_robot_prints_nothing_without_debug(fresh, capsys):
    fresh.m.time_pulse_us = lambda pin, level, timeout: -1  # nothing in range
    capsys.readouterr()

    fresh.m.AIDriver()

    assert capsys.readouterr().out == ""


def test_long_hold_state_saves_the_log_and_keeps_its_length(fresh):
    saved = []

    def flush_buffer():
        saved.append(True)
        fresh.clock["ms"] += 80  # the flash write takes 80 ms

    fresh.m.eventlog.flush_buffer = flush_buffer
    fresh.m.hold_state(1)
    fresh.m.hold_state(0.1)  # too short to bother

    assert saved == [True]
    assert fresh.slept == [pytest.approx(0.92), 0.1]


def test_startup_flash_blinks_5_times_and_restores_the_pin(fresh):
    class FakePin:
        def __init__(self):
            self.v = 1
            self.ons = 0

        def value(self, v=None):
            if v is None:
                return self.v
            self.v = v

        def on(self):
            self.v = 1
            self.ons += 1

        def off(self):
            self.v = 0

    pin = FakePin()
    fresh.m._startup_flash(pin)

    assert pin.ons == 5
    assert pin.v == 1
