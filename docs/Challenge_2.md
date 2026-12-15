# Challenge 2

In this challenge, students will modify their existing code so that their robot moves in a perfect circle with an approximate diameter of 1500mm and then comes to a stop.

## Success Criteria

My robot moves in circle and comes to a stop.

> [!Note]
> In the simulator, your robot must drive all the way round the **green circle** (staying within 100 mm of it) and **stop** inside the FINISH box where it started (driving through it doesn't count). Small loops, or loops that leave the green track, don't count.

## Before You Begin

1. Complete [Module 2: Calculations and Turtle!](https://groklearning.com/learn/python-for-beginners/2/0/) to learn about mathematical calculations in the Python language.
2. Complete [Frog Hop Stage 3: Variables & maths](https://tempehs.github.io/AIDriver_MicroPython_Challanges/frog.html?stage=3) to practise variables and counter loops with blocks, then see them written as AIDriver Python.

## Flowchart Of The Algorithm

```mermaid
flowchart TD
    A[Start Program] --> B[Setup Robot]
    B --> C[Initialize variables]
    C --> D{Is counter less than 1?}
    D -->|Yes| E[Drive Backward until time ends]
    E --> F[Apply brake to stop robot]
    F --> G[Increment counter by 1]
    G --> D
    D -->|No| H[End Program]

    style A fill:#e1f5fe,color:#000000
    style B fill:#000000, color:#ffffff
    style C fill:#000000, color:#ffffff
    style D fill:#ffecb3,color:#000000
    style E fill:#e8f5e8,color:#000000
    style F fill:#ffcdd2,color:#000000
    style G fill:#fff3e0,color:#000000
    style H fill:#e1f5fe,color:#000000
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

## Step 2

Because the `while True:` control loop runs forever, we need to add a logic control structure, so it only runs once then stops.

```python
from aidriver import AIDriver, hold_state

import aidriver

aidriver.DEBUG_AIDRIVER = True
my_robot = AIDriver()

my_counter = 0
wheel_speed = 180
speed_adjust = 0
move_time = 0

while my_counter < 1:
  my_robot.drive_backward(wheel_speed - speed_adjust, wheel_speed + speed_adjust)
  hold_state(move_time)
  my_robot.brake()
  hold_state(1)
  my_counter = my_counter + 1
```

Use `hold_state(seconds)` any time you want the robot to keep doing the same thing for a short time **and** record that pause in `event_log.txt`.

If you see an error while editing this code, check `Common_Errors.md`.

## Step 3

Your challenge is to:

1. Review the math behind my_robot.drive_forward(R, L) (right wheel first, then left wheel) and modify the values assigned to wheel_speed and speed_adjust so your robot moves in the desired circle size.
2. Update the value of move_time so the robot travels for approximately the time needed to complete one full circle.
3. Then further modify your code to:
   1. Drive a circle forward.
   2. Drive a clockwise and anti-clockwise circle.
   3. Drive 2, 3, 4 circles
   4. Drive a figure 8.

> [!Caution]
> To avoid damaging your computer or robot, first save your main.py file. Next, disconnect your robot from your computer, then place it on the floor in an area with enough space for it to move safely before powering it on.

## Debugging Tips – Test Small, Test Often

- Change **one variable at a time** (e.g. `speed_adjust` or `move_time`) and test.
- Run your code after every small change instead of writing everything at once.
- If you are unsure whether the loop is running, add a temporary line:

  ```python
  print("Loop running")
  ```

- Start from your working Challenge 1 solution and then extend it, rather than rewriting everything.

## Step 4 Save Your Code

1. Copy all your code from `main.py`.
2. Paste it in your portfolio under "Challenge 2".
