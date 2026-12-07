# FREEZE TEST BATCH 6: timers, second core, sleep (most likely to freeze)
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

import machine
import _thread
from machine import Timer

thread = {"stop": False, "done": True}


def timer_test(start, period, callback, main_loop):
    timer = Timer(period=period, mode=Timer.PERIODIC, callback=callback)
    try:
        while running(start):
            main_loop()
    finally:
        timer.deinit()


def timer_drives(start):
    timer_test(start, 10, lambda t: robot.drive_forward(200, 200), lambda: hold_state(0.1))


def timer_prints(start):
    timer_test(start, 1, lambda t: print("tick"), lambda: None)


def timer_reads_sensor(start):
    timer_test(start, 20, lambda t: robot.read_distance(), lambda: robot.drive_forward(200, 200))


def timer_raises(start):
    def broken(t):
        1 / 0

    timer_test(start, 10, broken, lambda: hold_state(0.1))


def thread_test(start, worker, main_loop):
    thread["stop"] = False
    thread["done"] = False

    def body():
        try:
            worker()
        finally:
            thread["done"] = True

    _thread.start_new_thread(body, ())
    try:
        while running(start):
            main_loop()
    finally:
        thread["stop"] = True
        while not thread["done"]:
            time.sleep_ms(10)


def thread_drives(start):  # both cores driving and writing the event log
    def worker():
        speed = 100
        while not thread["stop"]:
            speed = 100 if speed >= 250 else speed + 1
            robot.drive_forward(speed, speed)

    thread_test(start, worker, lambda: robot.rotate_left(200))


def thread_spins_while_flash_writes(start):
    def worker():
        while not thread["stop"]:
            pass

    def main_loop():
        with open("test.txt", "w") as f:
            f.write("x" * 500)

    thread_test(start, worker, main_loop)


def thread_reads_sensor(start):
    def worker():
        while not thread["stop"]:
            robot.read_distance()

    thread_test(start, worker, lambda: robot.drive_forward(200, 200))


def lightsleep_loop(start):  # may drop USB
    while running(start):
        robot.drive_forward(200, 200)
        machine.lightsleep(100)


mark("===== BATCH 6 (timers, threads, sleep) =====")
run("6.1 timer drives every 10 ms", timer_drives)
run("6.2 timer prints every 1 ms", timer_prints)
run("6.3 timer reads sensor every 20 ms", timer_reads_sensor)
run("6.4 timer callback raises", timer_raises)
run("6.5 second core drives + event log", thread_drives)
run("6.6 second core spins during file writes", thread_spins_while_flash_writes)
run("6.7 second core reads sensor", thread_reads_sensor)
run("6.8 machine.lightsleep(100) loop", lightsleep_loop)
mark("===== BATCH 6 COMPLETE - no freeze =====")
