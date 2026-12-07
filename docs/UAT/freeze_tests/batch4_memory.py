# FREEZE TEST BATCH 4: memory and errors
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



def list_until_memory_error(start):
    while running(start):
        readings = []
        try:
            while running(start):
                readings.append("reading {} mm".format(len(readings)))
        except MemoryError:
            pass
        print("filled RAM with", len(readings), "readings")
        readings = None
        gc.collect()


def fragment_heap(start):
    keep = []
    count = 0
    while running(start):
        text = "x" * (count % 200)
        if count % 2 == 0:
            keep.append(text)
        if len(keep) > 2000:
            keep = keep[1000:]
        count += 1
        if count % 500 == 0:
            robot.drive_forward(200, 200)


def recursion_errors(start):
    def deeper(n):
        return deeper(n + 1)

    while running(start):
        try:
            deeper(0)
        except RuntimeError:
            pass


def exception_storm(start):
    while running(start):
        try:
            robot.drive_fowrard(200, 200)
        except AttributeError:
            pass
        try:
            1 / 0
        except ZeroDivisionError:
            pass


def drive_with_low_ram(start):
    gc.collect()
    block = bytearray(gc.mem_free() - 8192)
    while running(start):
        robot.drive_forward(200, 200)
        robot.read_distance()
        hold_state(0.01)
    block = None


mark("===== BATCH 4 (memory and errors) =====")
run("4.1 fill RAM until MemoryError, repeat", list_until_memory_error)
run("4.2 heap fragmentation", fragment_heap)
run("4.3 recursion errors", recursion_errors)
run("4.4 exception storm", exception_storm)
run("4.5 drive + sensor with 8 KB RAM free", drive_with_low_ram)
mark("===== BATCH 4 COMPLETE - no freeze =====")
