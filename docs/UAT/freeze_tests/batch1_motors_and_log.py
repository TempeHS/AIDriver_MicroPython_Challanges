# FREEZE TEST BATCH 1: motor commands and the event log (flash writes)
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

import random


def drive_no_pause(start):
    while running(start):
        robot.drive_forward(200, 200)


def three_commands_no_pause(start):  # defeats repeat collapsing: flash write every call
    while running(start):
        robot.drive_forward(200, 200)
        robot.rotate_left(200)
        robot.brake()


def changing_speed_no_pause(start):  # every log line different
    speed = 100
    while running(start):
        speed = 100 if speed >= 250 else speed + 1
        robot.drive_forward(speed, speed)


def random_commands_no_pause(start):
    while running(start):
        pick = random.randint(0, 4)
        speed = random.randint(0, 255)
        if pick == 0:
            robot.drive_forward(speed, random.randint(0, 255))
        elif pick == 1:
            robot.drive_backward(speed, random.randint(0, 255))
        elif pick == 2:
            robot.rotate_left(speed)
        elif pick == 3:
            robot.rotate_right(speed)
        else:
            robot.brake()


def tiny_hold_state(start):
    while running(start):
        robot.drive_forward(200, 200)
        hold_state(0.001)
        robot.rotate_right(150)
        hold_state(0.001)


def out_of_range_speeds(start):  # warnings + ValueError every call
    while running(start):
        robot.drive_forward(300, 70000)
        robot.rotate_left(10)
        try:
            robot.drive_forward(-1, 200)
        except ValueError:
            pass


mark("===== BATCH 1 (motors + event log) =====")
run("1.1 drive_forward, no pause", drive_no_pause)
run("1.2 three commands, no pause", three_commands_no_pause)
run("1.3 changing speed, no pause", changing_speed_no_pause)
run("1.4 random commands, no pause", random_commands_no_pause)
run("1.5 hold_state(0.001)", tiny_hold_state)
run("1.6 bad speeds (warnings, ValueError)", out_of_range_speeds)
mark("===== BATCH 1 COMPLETE - no freeze =====")
