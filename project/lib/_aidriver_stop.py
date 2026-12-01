"""Run by the AIDriver firmware every time main.py ends.

The firmware build patches MicroPython's rp2 ``main.c`` to execute this
frozen module after ``main.py`` finishes, crashes or is stopped with Ctrl-C
(see ``patch_main_c`` in ``.devcontainer/common_functions.sh``). Otherwise
the motor PWM keeps running and the robot drives off on its own.

It only acts on modules the program already imported, so it does nothing
for programs that never used the robot.
"""

import sys

_m = sys.modules.get("aidriver")
if _m is not None:
    try:
        _m._program_ended()
    except Exception:
        pass

_m = sys.modules.get("eventlog")
if _m is not None:
    try:
        _m.flush()
    except Exception:
        pass

del sys, _m
