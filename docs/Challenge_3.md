# Challenge 3

In this challenge students will use the distance sensors to control how far the robot moves backwards from an object before coming to a stop.

## Success Criteria

My Robot moves 1000mm away from an object then comes to a stop.

## Before You Begin

1. Complete [Module 3: Asking questions and making decisions!](https://groklearning.com/learn/python-for-beginners/2/0/) to learn about asking questions and making decisions in the Python language.
2. Complete [Frog Hop Stage 4: Sensing & conditions](https://tempehs.github.io/AIDriver_MicroPython_Challanges/frog.html?stage=4) to practise using the distance sensor with blocks, then see it written as AIDriver Python.

## Flowchart Of The Algorithm

```mermaid
flowchart TD
    A[Start Program] --> B[Setup Robot]
    B --> C{Is ultrasonic sensor in error state?}
    C -->|Yes| D[Print Error Message]
    D --> C
    C -->|No| E[Initialize variables]
    E --> F{Main Control Loop}
    F --> G[Calculate distance remaining]
    G --> H{Is distance remaining less than 1000mm?}
    H -->|Yes| I[Drive backward]
    I --> J[Read current distance]
    J --> G
    H -->|No| K[Apply brake]
    K --> F

    style A fill:#e1f5fe,color:#000000
    style B fill:#000000,color:#ffffff
    style C fill:#ffecb3,color:#000000
    style D fill:#ffcdd2,color:#000000
    style E fill:#000000,color:#ffffff
    style F fill:#fff3e0,color:#000000
    style G fill:#e3f2fd,color:#000000
    style H fill:#ffecb3,color:#000000
    style I fill:#e8f5e8,color:#000000
    style J fill:#e3f2fd,color:#000000
    style K fill:#ffcdd2,color:#000000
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

Extend your code from Challenge 2 to use the ultrasonic sensor to determine whether the robot needs to reverse in order to position itself 1000mm away from the object it started next to. The robot should measure its distance, then reverse as needed until it is 1000mm from the starting object.

> [!important]
> The ultrasonic sensor will return `-1` if it is too close (less than 20mm) or too far (more than 2000mm) or in an error state.

```python
from aidriver import AIDriver, hold_state

import aidriver

aidriver.DEBUG_AIDRIVER = True
my_robot = AIDriver()

while my_robot.read_distance() == -1:
    print("Robot too close, too far or sensor is in error state")

my_counter = 0
start_distance = my_robot.read_distance()
current_distance = start_distance
distance_remaining = current_distance - start_distance
wheel_speed = 120
speed_adjust = 0
target_distance = 0

while True:
    while distance_remaining < target_distance:
        my_robot.drive_backward(wheel_speed - speed_adjust, wheel_speed + speed_adjust)
        current_distance = my_robot.read_distance()
        hold_state(0.1)
        distance_remaining = current_distance - start_distance
    my_robot.brake()
    hold_state(1)
    print(my_robot.read_distance())  # debug statement
    hold_state(0.1)
```

Here `hold_state(seconds)` keeps the robot doing the same thing for a short time **and** writes a matching line into `event_log.txt` so you can see when each pause happened.

If you get stuck or see strange error messages, see `Common_Errors.md`.

## Step 3

Your challenge is to:

1. Review the algorithm math behind my_robot.drive_forward(R, L) (right wheel first, then left wheel) and modify the values assigned to `target_distance` to achieve the required distance.
2. Modify the code to achieve the following:
   1. Drive forward if the robot is more than 1000mm from the object.
   2. Progressively decelerate the robot to a stop at the correct distance.

> [!Caution]
> To avoid damaging your computer or robot, first save your main.py file. Next, disconnect your robot from your computer, then place it on the floor in an area with enough space for it to move safely before powering it on.

## Debugging Tips – Test Small, Test Often

- Run your code after changing only a few lines, especially around the distance maths.
- Add temporary prints to see what the robot "thinks":

  ```python
  print("start:", start_distance, "current:", current_distance, "remaining:", distance_remaining)
  ```

- If you get stuck, compare your code line-by-line with the example in this challenge.
- Always start from the last version that moved the robot correctly and make gradual changes.

## Step 4 Save Your Code

1. Copy all your code from `main.py`.
2. Paste it in your portfolio under "Challenge 3".
