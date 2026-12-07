# FREEZE TEST BATCH 3: printing / USB output
# HOW TO USE
#   1. Upload this file as main.py (simulator: Upload & Run).
#   2. Watch the output. Each test runs for TEST_SECONDS and prints START/END.
#   3. If the robot freezes: unplug, plug back in, press Stop robot, then
#      read freeze_test.txt on the robot. The last START line with no END
#      line is the test that froze it.
#   4. "BATCH ... COMPLETE" means nothing in this batch froze the robot.

import time
import gc
import aidriver
from aidriver import AIDriver, hold_state

TEST_SECONDS = 20
robot = AIDriver()


def mark(text):
    print("[FREEZE TEST]", text)
    with open("freeze_test.txt", "a") as f:
        f.write(text + "\n")


def running(start):
    return time.ticks_diff(time.ticks_ms(), start) < TEST_SECONDS * 1000


def run(name, test):
    gc.collect()
    mark("START {}  (free RAM {})".format(name, gc.mem_free()))
    start = time.ticks_ms()
    try:
        test(start)
        result = "OK"
    except KeyboardInterrupt:
        raise
    except Exception as error:
        result = "ERROR " + repr(error)
    robot.brake()
    aidriver.DEBUG_AIDRIVER = False
    gc.collect()
    mark("END   {}  {}  ({} ms)".format(name, result, time.ticks_diff(time.ticks_ms(), start)))



def print_flood(start):
    count = 0
    while running(start):
        count += 1
        print("loop", count)


def print_huge_lines(start):
    line = "x" * 4000
    while running(start):
        print(line)


def print_no_newline(start):
    while running(start):
        print(".", end="")
    print()


def print_while_driving(start):
    count = 0
    while running(start):
        count += 1
        robot.drive_forward(200, 200)
        print("driving", count, robot.get_motor_speeds())


def print_formatted_floats(start):
    value = 0.0
    while running(start):
        value += 0.1
        print("{:.3f} {:e} {}".format(value, value * 1e10, [value] * 5))


mark("===== BATCH 3 (printing) =====")
run("3.1 print, no pause", print_flood)
run("3.2 print 4000-char lines", print_huge_lines)
run("3.3 print('.', end='')", print_no_newline)
run("3.4 print + drive, no pause", print_while_driving)
run("3.5 formatted floats, no pause", print_formatted_floats)
mark("===== BATCH 3 COMPLETE - no freeze =====")
