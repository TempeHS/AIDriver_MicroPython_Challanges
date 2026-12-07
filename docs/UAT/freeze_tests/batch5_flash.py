# FREEZE TEST BATCH 5: files and flash storage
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

import os


def remove(name):
    try:
        os.remove(name)
    except OSError:
        pass


def csv_logger_no_pause(start):
    count = 0
    try:
        while running(start):
            count += 1
            with open("test.csv", "a") as f:
                f.write("{},{}\n".format(count, robot.read_distance()))
            robot.drive_forward(200, 200)
    finally:
        remove("test.csv")


def rewrite_small_file(start):
    count = 0
    try:
        while running(start):
            count += 1
            with open("test.txt", "w") as f:
                f.write(str(count))
    finally:
        remove("test.txt")


def fill_storage_then_free(start):
    chunk = b"x" * 4096
    try:
        while running(start):
            try:
                with open("fill.bin", "ab") as f:
                    while running(start):
                        f.write(chunk)
            except OSError as error:
                print("storage full:", error)
                robot.drive_forward(200, 200)  # event log with full storage
                robot.brake()
                remove("fill.bin")
    finally:
        remove("fill.bin")


def many_files(start):
    try:
        while running(start):
            for i in range(100):
                with open("t{}.txt".format(i), "w") as f:
                    f.write("x" * 100)
            for i in range(100):
                remove("t{}.txt".format(i))
    finally:
        for i in range(100):
            remove("t{}.txt".format(i))


def log_and_file_writes(start):  # event log and student file both writing
    speed = 100
    try:
        while running(start):
            speed = 100 if speed >= 250 else speed + 1
            robot.drive_forward(speed, speed)
            with open("test.csv", "a") as f:
                f.write("{}\n".format(speed))
    finally:
        remove("test.csv")


mark("===== BATCH 5 (files and flash) =====")
run("5.1 CSV logger, no pause", csv_logger_no_pause)
run("5.2 rewrite small file, no pause", rewrite_small_file)
run("5.3 fill storage, then free it", fill_storage_then_free)
run("5.4 create/delete 100 files", many_files)
run("5.5 event log + file writes together", log_and_file_writes)
mark("===== BATCH 5 COMPLETE - no freeze =====")
