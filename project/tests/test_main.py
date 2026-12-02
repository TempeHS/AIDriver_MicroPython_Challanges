"""main.py is the default hardware test the firmware writes to the robot."""

import importlib
import runpy
from pathlib import Path

import pytest

MAIN_PY = Path(__file__).resolve().parents[1] / "main.py"


class FakeRobot:
    def __init__(self):
        self.calls = []

    def drive_forward(self, right, left):
        self.calls.append(("drive_forward", right, left))

    def drive_backward(self, right, left):
        self.calls.append(("drive_backward", right, left))

    def rotate_right(self, speed):
        self.calls.append(("rotate_right", speed))

    def rotate_left(self, speed):
        self.calls.append(("rotate_left", speed))

    def brake(self):
        self.calls.append(("brake",))

    def read_distance(self):
        self.calls.append(("read_distance",))
        return 500


@pytest.fixture
def aidriver(monkeypatch):
    # Other tests reload aidriver, so patch whichever copy main.py will import.
    module = importlib.import_module("aidriver")
    monkeypatch.setattr(module, "hold_state", lambda *_args: None)
    monkeypatch.setattr(module, "DEBUG_AIDRIVER", False)
    return module


def test_main_handles_initialisation_failure(aidriver, monkeypatch, capsys):
    def failing_driver(*args, **kwargs):
        raise RuntimeError("hardware missing")

    monkeypatch.setattr(aidriver, "AIDriver", failing_driver)

    with pytest.raises(SystemExit):
        runpy.run_path(str(MAIN_PY))

    out = capsys.readouterr().out
    assert "Failed to initialise AIDriver: hardware missing" in out


def test_main_runs_sequence(aidriver, monkeypatch, capsys):
    robot = FakeRobot()
    monkeypatch.setattr(aidriver, "AIDriver", lambda: robot)

    runpy.run_path(str(MAIN_PY))

    assert robot.calls == [
        ("drive_forward", 200, 200),
        ("brake",),
        ("drive_backward", 200, 200),
        ("brake",),
        ("rotate_right", 200),
        ("brake",),
        ("rotate_left", 200),
        ("brake",),
    ] + [("read_distance",)] * 5
    assert "All hardware tests completed." in capsys.readouterr().out
