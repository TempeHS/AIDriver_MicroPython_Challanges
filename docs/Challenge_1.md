# Challenge 1

In this challenge students will create their first mechatronics program and balance the motors so their robot drives in a straight line.

## Success Criteria

My robot moves is a straight line.

## Before You Begin

1. Complete [Module 1: Write your first program!](https://groklearning.com/learn/python-for-beginners/1/0/) to learn the basics of the Python language.
2. Complete [Frog Hop Stage 1: Sequencing](https://tempehs.github.io/AIDriver_MicroPython_Challanges/frog.html?stage=1) and [Stage 2: Loops](https://tempehs.github.io/AIDriver_MicroPython_Challanges/frog.html?stage=2) to practise the logic with blocks, then see it written as AIDriver Python.

## Flowchart Of The Algorithm

```mermaid
flowchart TD
    A[Start Program] --> B[Setup Robot]
    B --> C{Control Loop}
    C --> D[Drive forward]
    D --> C

    style A fill:#e1f5fe,color:#000000
    style C fill:#fff3e0,color:#000000
    style D fill:#e8f5e8,color:#000000
    style B fill:#000000, color:#ffffff
```

## Step 1

You need **Chrome** or **Edge** on a computer or Chromebook (Firefox and Safari can't connect to the robot).

1. Make sure your battery power switch is off.
2. Open the [AIDriver Simulator](https://tempehs.github.io/AIDriver_MicroPython_Challanges/simulator.html).
3. Plug your robot into your computer with a USB cable.
4. Press **Connect robot** above the code editor.
5. Select your robot in the list (usually **Board CDC** followed by a port such as `COM5`) and press **Connect**.
6. Check the status says **Pico connected**.
7. Write your code in the simulator's code editor, then press **Upload** and wait for `✅ Uploaded to robot as main.py`.

![Animated simulator connection and upload instructions](images/simulator_connect_upload.gif "Animated simulator connection and upload instructions")

> [!Note]
> If you can't use the simulator, follow [Upload from Arduino MicroPython Lab](Assembly_Instructions.md#upload-from-arduino-micropython-lab) instead. For error messages see [Common Errors - Problems uploading from the simulator](Common_Errors.md#10-problems-uploading-from-the-simulator).

> [!Tip]
> Once your robot is connected:
>
> - **Upload** saves the code in the simulator's editor to your robot as `main.py`. Unplug the cable and switch the robot on to run it.
> - **Upload & Run** saves it and runs it straight away while still plugged in (the motors stay off until you switch the battery on). Anything your program prints appears in the debug panel as `[Robot]` lines.
> - **Logs** opens your robot's `event_log.txt` (this run) and `event_log_prev.txt` (the previous run) in a new tab.
> - **Stop robot** stops the program running on the robot.
>
> The other buttons stay greyed out until your robot is connected. Hover over any button to see what it does.
>
> Only one program can use the robot at a time: close MicroPython Lab before you press Connect robot.

## Step 2

Edit `main.py` so the top of your program imports the dependencies and instantiate (programming metalanguage for create) a copy of the AIDriver class (pre-written values and functions) that will be referred to as `my_robot` in your program.

In mechatronics this is called the setup routine, this is where your robot is configured and necessary variables assigned values, ready for your control loop.

```python
from aidriver import AIDriver, hold_state

import aidriver

aidriver.DEBUG_AIDRIVER = True
my_robot = AIDriver()
```

If you get stuck or see error messages, see `Common_Errors.md`.

## Step 3

Add a `while` loop, the while loop runs forever and will contain the main program of your robot.

In mechatronics this is called your control loop or loop.

```python
from aidriver import AIDriver, hold_state

import aidriver

aidriver.DEBUG_AIDRIVER = True
my_robot = AIDriver()

while True:
    # Write code here
```

If you get an error you don’t recognise, check `Common_Errors.md`.

## Step 4

Add the drive forward command and a short **hold_state** command so the processor has time to respond and the pause is recorded in the event log.

The code `my_robot.drive_forward(200, 200)` is an instruction to drive the robot forward with a speed setting of 200 on the right wheel and a speed setting of 200 on the left wheel (the first number is always the right wheel, the second the left wheel). You can set the speed an where between 0 (slowest) and 255 (fastest).

> [!Important]
>
> - Any value below 120 typically doesn't provide enough power to the wheels, so the motors may not respond reliably at lower speeds.
> - Higher speeds give your robot less time to make decisions and react.
> - A speed around 200 is generally optimal for completing all the challenges.

```python
from aidriver import AIDriver, hold_state

import aidriver

aidriver.DEBUG_AIDRIVER = True
my_robot = AIDriver()

while True:
    my_robot.drive_forward(200, 200)
    hold_state(0.1)
```

Here `hold_state(0.1)` means:

- Keep doing the same thing for 0.1 seconds.
- Add a line to `event_log.txt` such as `Robot holding state for 0.10 second(s)`.

If the code doesn’t run or you see an error, see `Common_Errors.md`.

## Step 5

> [!Caution]
> To avoid damaging your computer or robot, first save your main.py file. Next, disconnect your robot from your computer, then place it on the floor in an area with enough space for it to move safely before powering it on.

Your challenge is to balance the motors. Due to various factors, the motors may not respond equally to the same speed value. Your task is to experiment with and adjust the initial values of 200 & 200 to find the optimal settings that allow your robot to drive in a straight line.

> [!Tip]
>
> - If your robot veers to the right, either increase the speed of the right wheel or decrease the speed of the left wheel (e.g., my_robot.drive_forward(204, 200)).
> - If your robot veers to the left, either increase the speed of the left wheel or decrease the speed of the right wheel (e.g., my_robot.drive_forward(200, 204)).
> - Continue fine-tuning the speed values and testing until your robot moves as straight as possible.

## Debugging Tips – Test Small, Test Often

- Run your code after every **3–5 lines** you change.
- If something confusing happens, temporarily add:

  ```python
  print("HERE 1")
  ```

  to check if that part of the code is running.

- For Challenge 1, always start from your **last working version** and make small adjustments to the speeds.

## Step 7 Save your Code

1. Copy all your code from `main.py`.
2. Paste it in your portfolio under "Challenge 1".
