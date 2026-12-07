# FREEZE TEST BATCH 2: ultrasonic sensor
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



def read_no_pause(start):
    while running(start):
        robot.read_distance()


def wait_for_reading_busy(start):  # Challenge 3/4 starter: while read == -1: pass
    while running(start):
        while robot.read_distance() == -1 and running(start):
            pass


def read_and_drive_no_pause(start):  # Challenge 5/6 style
    while running(start):
        distance = robot.read_distance()
        if distance != -1 and distance < 300:
            robot.rotate_left(200)
        else:
            robot.drive_forward(200, 200)


def read_debug_mode(start):  # Challenge 5 starter turns debug on
    aidriver.DEBUG_AIDRIVER = True
    while running(start):
        robot.read_distance()
        robot.drive_forward(200, 200)


def read_and_print(start):
    while running(start):
        print("distance:", robot.read_distance())


def read_with_short_hold(start):
    while running(start):
        robot.drive_forward(200, 200)
        robot.read_distance()
        hold_state(0.05)


mark("===== BATCH 2 (ultrasonic sensor) =====")
run("2.1 read_distance, no pause", read_no_pause)
run("2.2 while read_distance() == -1: pass", wait_for_reading_busy)
run("2.3 read + drive/turn, no pause", read_and_drive_no_pause)
run("2.4 DEBUG_AIDRIVER read + drive", read_debug_mode)
run("2.5 print(read_distance()), no pause", read_and_print)
run("2.6 read + hold_state(0.05)", read_with_short_hold)
mark("===== BATCH 2 COMPLETE - no freeze =====")
