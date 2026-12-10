/**
 * Frog Hop - levels
 *
 * Layout characters (see pond.js):
 *   ~ water  o pad  # log  F flower  * fly  S start  Z start + flower  m mist pad
 *
 * Level fields:
 *   id, stage, title, dir (start direction, default "N"),
 *   task          one sentence: what to do (shown above the blocks)
 *   explain[]     the new idea, in plain words (instructions card)
 *   steps[]       how to do it, step by step (instructions card)
 *   hints[]       revealed one at a time by the Hint button
 *   layouts[][]   one layout, or several that the program must ALL solve
 *   goal          { type: "reach" | "end", flower, allFlies, croak: "flies" | "distance" }
 *                 reach: win the moment the goal is met; end: checked when the program ends
 *   toolbox[]     block keys (see blocks.js); the start block is always there
 *   maxBlocks     block limit for ★★★ (numbers and text are free); ★★ allows STAR_SLACK more
 *   starter       program loaded on a fresh start ("Fix the Frog" levels)
 *   solution      reference program (tests check it wins on every layout)
 *   mist          looks that return -1 at the start ("morning mist")
 *   requires[]    node types the program MUST use to complete the level (the skill it practises)
 *   variables[]   variable names made ready in the workspace
 *   maxSteps      step limit before the frog gets tired
 *   pythonNote    what to notice in the Python panel
 */

const FrogLevels = (function () {
  "use strict";

  const A = FrogAst;

  const STAGES = [
    { id: 1, title: "Sequencing", skill: "Put steps in the right order.", prepares: "Challenge 1" },
    { id: 2, title: "Loops", skill: "Repeat steps without writing them again.", prepares: "Challenges 1, 2 and 4" },
    { id: 3, title: "Variables & maths", skill: "Store numbers and change them.", prepares: "Challenge 2" },
    { id: 4, title: "Sensing & conditions", skill: "Use the frog's eyes (the robot's ultrasonic sensor).", prepares: "Challenge 3" },
    { id: 5, title: "Decisions", skill: "Choose what to do with if and else.", prepares: "Challenge 5" },
    { id: 6, title: "Functions", skill: "Name a group of steps and reuse it.", prepares: "Challenge 5" },
    { id: 7, title: "Algorithms", skill: "Combine everything to solve any pond.", prepares: "Challenge 6" },
  ];

  /**
   * Put a ring of water round a layout, so the pond is bigger than the
   * lily pads: a frog that hops too far lands in the water.
   */
  const moat = (rows) => {
    const width = Math.max(...rows.map((r) => r.length));
    const water = "~".repeat(width + 2);
    return [water, ...rows.map((r) => `~${r.padEnd(width, "~")}~`), water];
  };

  const MOVES = ["hop", "turn_left", "turn_right"];
  const REACH_FLOWER = { type: "reach", flower: true };
  const END_ON_FLOWER = { type: "end", flower: true };

  const LEVELS = [
    // ---------------- Stage 1: Sequencing ----------------
    {
      id: 1,
      stage: 1,
      title: "First Hop",
      task: "Get the frog to stop on the flower.",
      explain: [
        "Your program is a list of instructions. The frog does them in order, from top to bottom.",
        "A hop block moves the frog forward one lily pad.",
      ],
      steps: [
        "Find the ▶ when run block in the Blocks area.",
        "Drag a hop block from the left and snap it under ▶ when run.",
        "Count the lily pads between the frog and the flower. Add one hop for each pad.",
        "Press Run. If the frog hops too far it lands in the water: take a hop away and try again.",
      ],
      hints: [
        "Count the pads between the frog and the flower.",
        "Each hop block moves the frog one pad forward. One hop too many and it splashes into the water.",
      ],
      layouts: [moat(["~F~", "~o~", "~o~", "~S~"])],
      goal: END_ON_FLOWER,
      toolbox: ["hop"],
      maxBlocks: 3,
      solution: A.program([A.hop(), A.hop(), A.hop()]),
      pythonNote: "Each hop block becomes three lines of AIDriver code: drive_forward starts both wheels, hold_state waits hop_time seconds while the robot moves, and brake stops it.",
    },
    {
      id: 2,
      stage: 1,
      title: "Round the Corner",
      task: "Get round the corner and stop on the flower.",
      explain: [
        "A turn block spins the frog a quarter turn on the spot. It doesn't move the frog to a new pad.",
        "Left and right mean the frog's left and right, not yours. Look at which way the frog's eyes are facing.",
      ],
      steps: [
        "Count the pads up to the corner, and add that many hops.",
        "Add a turn block. Choose left or right from its menu.",
        "Add hops to get from the corner to the flower.",
        "Press Run to test. Press Step to watch it one block at a time.",
      ],
      hints: [
        "Turns are the frog's left and right, not yours. Look at which way it faces.",
        "Hop up two pads, then turn right.",
      ],
      layouts: [moat(["~~~~~", "~ooF~", "~o~~~", "~S~~~"])],
      goal: END_ON_FLOWER,
      toolbox: MOVES,
      maxBlocks: 5,
      solution: A.program([A.hop(), A.hop(), A.turnRight(), A.hop(), A.hop()]),
      pythonNote: "A turn is also three lines: rotate_right (or rotate_left) spins the robot on the spot, hold_state waits turn_time seconds, then brake stops it.",
    },
    {
      id: 3,
      stage: 1,
      title: "Zig-Zag",
      task: "Follow the zig-zag path and stop on the flower.",
      explain: [
        "Longer programs need planning. Work out the whole path before you start dragging blocks.",
      ],
      steps: [
        "Trace the path with your finger, starting from the frog.",
        "Each time the path goes straight, add hops. Each time it bends, add a turn.",
        "Check each turn: is it the frog's left or the frog's right?",
        "Press Run. If something goes wrong, press Step to find the block that's wrong.",
      ],
      hints: [
        "The path goes: 2 pads up, turn, 2 pads, turn ... Spot the pattern.",
        "The turns go right, left, right, left.",
      ],
      layouts: [moat(["~~~~F", "~~~~o", "~~ooo", "~~o~~", "ooo~~", "o~~~~", "S~~~~"])],
      goal: END_ON_FLOWER,
      toolbox: MOVES,
      maxBlocks: 14,
      solution: A.program([
        A.hop(), A.hop(), A.turnRight(), A.hop(), A.hop(), A.turnLeft(),
        A.hop(), A.hop(), A.turnRight(), A.hop(), A.hop(), A.turnLeft(),
        A.hop(), A.hop(),
      ]),
      pythonNote: "Python runs the lines from top to bottom, the same order as your blocks.",
    },
    {
      id: 4,
      stage: 1,
      title: "Fix the Frog: Log in the Way",
      task: "Fix the program so the frog gets round the log and stops on the flower.",
      explain: [
        "A bug is a mistake in a program. This program is nearly right, but it has one bug.",
        "Hopping into a log is a 'bonk': the frog can't go through logs.",
        "Debugging means finding and fixing bugs. A good way to do it is to run the program one block at a time.",
      ],
      steps: [
        "Press Step. The frog does one block, and that block lights up.",
        "Keep pressing Step and watch the frog. Stop when it does something wrong.",
        "Look at the blocks just before that point. Is a block missing, or in the wrong order?",
        "Fix the blocks, then press Run to test.",
      ],
      hints: [
        "Watch where the frog is when it bonks. Is it past the log yet?",
        "Going up the side of the log takes 2 hops, not 1.",
      ],
      layouts: [moat(["~~F~~", "~~oo~", "~~#o~", "~~oo~", "~~S~~"])],
      goal: END_ON_FLOWER,
      toolbox: MOVES,
      maxBlocks: 10,
      starter: A.program([
        A.hop(), A.turnRight(), A.hop(), A.turnLeft(), A.hop(),
        A.turnLeft(), A.hop(), A.turnRight(), A.hop(),
      ]),
      solution: A.program([
        A.hop(), A.turnRight(), A.hop(), A.turnLeft(), A.hop(), A.hop(),
        A.turnLeft(), A.hop(), A.turnRight(), A.hop(),
      ]),
      pythonNote: "A missing step in the blocks is a missing step in the Python: the robot turns too early and drives into the obstacle. Stepping line by line is how you'll debug your robot too.",
    },

    // ---------------- Stage 2: Loops ----------------
    {
      id: 5,
      stage: 2,
      title: "Long Log Bridge",
      task: "Hop all the way to the flower, using as few blocks as you can.",
      explain: [
        "A loop repeats blocks. The 'repeat 4 times' block runs the blocks inside it 4 times.",
        "Loops make programs shorter. Instead of 8 hop blocks, you can use 1 hop inside a repeat block.",
      ],
      steps: [
        "Drag a 'repeat 4 times' block under ▶ when run.",
        "Put one hop block inside the repeat block's mouth.",
        "Count the hops the frog needs, and type that number into the repeat block.",
        "Press Run. Use only 2 blocks to earn ★★★.",
      ],
      hints: [
        "Put one hop inside a repeat block.",
        "Count the hops: 8.",
      ],
      layouts: [moat(["~F~", "~o~", "~o~", "~o~", "~o~", "~o~", "~o~", "~o~", "~S~"])],
      goal: END_ON_FLOWER,
      requires: ["repeat"],
      toolbox: ["hop", "repeat"],
      maxBlocks: 2,
      solution: A.program([A.repeat(8, [A.hop()])]),
      pythonNote: "Python has no 'repeat 8 times', so the robot code counts: my_counter starts at 0 and goes up by 1 each time, while it is less than 8.",
    },
    {
      id: 6,
      stage: 2,
      title: "Pond Square",
      task: "Eat every fly and finish back on the flower you started on.",
      explain: [
        "The frog's path is a square. A square is the same thing four times: go along one side, then turn at the corner.",
        "When you spot a pattern that repeats, put the pattern inside a repeat block.",
      ],
      steps: [
        "Work out one side of the square: how many hops, and which way to turn at the corner?",
        "Put those blocks inside a repeat block.",
        "Set the repeat number to the number of sides.",
        "Press Run. The frog must end on the flower with every fly eaten.",
      ],
      hints: [
        "One side of the square is 3 hops and a turn.",
        "Repeat that 4 times, once for each side.",
      ],
      layouts: [["~~~~~~", "~****~", "~*~~*~", "~*~~*~", "~Z***~", "~~~~~~"]],
      goal: { type: "end", flower: true, allFlies: true },
      requires: ["repeat"],
      toolbox: ["hop", "turn_left", "turn_right", "repeat"],
      maxBlocks: 5,
      solution: A.program([A.repeat(4, [A.hop(), A.hop(), A.hop(), A.turnRight()])]),
      pythonNote: "Everything indented under the while line is inside the loop. Python uses indentation instead of the block's C shape.",
    },
    {
      id: 7,
      stage: 2,
      title: "Stairs",
      task: "Climb the stairs and stop on the flower.",
      explain: [
        "Some paths repeat a pattern that has more than one step. Find the smallest piece of the path that repeats.",
      ],
      steps: [
        "Look at one stair: the frog hops, turns, hops, then turns back.",
        "Put those 4 blocks inside a repeat block.",
        "Count the stairs and set the repeat number.",
        "Press Run.",
      ],
      hints: [
        "One stair is: hop, turn right, hop, turn left.",
        "There are 4 stairs.",
      ],
      layouts: [moat(["~~~oF", "~~oo~", "~oo~~", "oo~~~", "S~~~~"])],
      goal: END_ON_FLOWER,
      requires: ["repeat"],
      toolbox: ["hop", "turn_left", "turn_right", "repeat"],
      maxBlocks: 5,
      solution: A.program([A.repeat(4, [A.hop(), A.turnRight(), A.hop(), A.turnLeft()])]),
      pythonNote: "Everything for one stair is indented under the while line, so it repeats. The my_counter = my_counter + 1 line at the end counts each time round.",
    },
    {
      id: 8,
      stage: 2,
      title: "Keep Hopping",
      task: "Get to the flower using 'repeat forever'.",
      explain: [
        "'repeat forever' runs the blocks inside it again and again. It never stops by itself.",
        "In this level it stops when the frog reaches the flower. On a real robot, a forever loop keeps going until the robot is switched off.",
      ],
      steps: [
        "Find the pattern in the path. It repeats after every two steps of the staircase.",
        "Put the pattern inside 'repeat forever'.",
        "Press Run and watch the frog repeat the pattern until it reaches the flower.",
      ],
      hints: [
        "Find the pattern: 2 hops, turn right, 2 hops, turn left.",
        "Put the pattern inside repeat forever.",
      ],
      layouts: [moat(["~~~~~~F", "~~~~~~o", "~~~~ooo", "~~~~o~~", "~~ooo~~", "~~o~~~~", "ooo~~~~", "o~~~~~~", "S~~~~~~"])],
      goal: REACH_FLOWER,
      requires: ["forever"],
      toolbox: ["hop", "turn_left", "turn_right", "forever"],
      maxBlocks: 7,
      solution: A.program([
        A.forever([A.hop(), A.hop(), A.turnRight(), A.hop(), A.hop(), A.turnLeft()]),
      ]),
      pythonNote: "while True: repeats forever. Here the level stops it at the flower, but on the real robot a while True loop never stops by itself. That's why robot programs usually have one: the robot keeps running.",
    },
    {
      id: 9,
      stage: 2,
      title: "Fix the Frog: One Too Many",
      task: "Fix the loop so the frog stops on the flower.",
      explain: [
        "This program has a bug in its loop: the frog hops one time too many and ends up in the water.",
        "When a loop repeats once too often, or once too few, it's called an 'off-by-one' bug. They are very common.",
      ],
      steps: [
        "Count the pads from the frog to the flower.",
        "Look at the loop: it does 1 hop each time round. How many times does it repeat?",
        "Change the number in the loop so it repeats once for each pad.",
        "Press Run to test.",
      ],
      hints: [
        "Count the pads: how many hops does the frog need? How many times does the loop repeat?",
        "The frog needs 6 hops, but the loop repeats 7 times. That's one too many.",
      ],
      layouts: [moat(["~~~", "~F~", "~o~", "~o~", "~o~", "~o~", "~o~", "~S~"])],
      goal: END_ON_FLOWER,
      requires: ["repeat"],
      toolbox: ["hop", "turn_left", "turn_right", "repeat"],
      maxBlocks: 2,
      starter: A.program([A.repeat(7, [A.hop()])]),
      solution: A.program([A.repeat(6, [A.hop()])]),
      pythonNote: "Off-by-one bugs (one loop too many or too few) are very common. Check the number in the while line: while my_counter < 6 runs for 0, 1, 2, 3, 4 and 5. That's 6 times.",
    },

    // ---------------- Stage 3: Variables & maths ----------------
    {
      id: 10,
      stage: 3,
      title: "Fly Counter",
      task: "Eat all 6 flies, count them with a variable, then croak the total.",
      explain: [
        "A variable is a named box that stores a number. This level has a variable called fly_count.",
        "'set fly_count to 0' puts 0 in the box. 'change fly_count by 1' adds 1 to whatever is in the box.",
        "'croak' makes the frog say something. Put a variable in a croak block and the frog says its number.",
      ],
      steps: [
        "The program already sets fly_count to 0 and hops 6 times.",
        "Inside the loop, after the hop, add 'change fly_count by 1'.",
        "After the loop (not inside it), add a croak block.",
        "Drag the round fly_count block into the croak block's slot, on top of \"Ribbit!\".",
        "Press Run. The frog should croak 6.",
      ],
      hints: [
        "Add 'change fly_count by 1' inside the loop, after the hop.",
        "After the loop, croak fly_count. Drag the fly_count block into the croak slot.",
      ],
      layouts: [moat(["~~~", "~*~", "~*~", "~*~", "~*~", "~*~", "~*~", "~S~"])],
      goal: { type: "end", allFlies: true, croak: "flies" },
      requires: ["change"],
      toolbox: ["hop", "repeat", "set", "change", "var", "croak", "text"],
      variables: ["fly_count"],
      maxBlocks: 6,
      starter: A.program([A.set("fly_count", 0), A.repeat(6, [A.hop()])]),
      solution: A.program([
        A.set("fly_count", 0),
        A.repeat(6, [A.hop(), A.change("fly_count", 1)]),
        A.croak(A.v("fly_count")),
      ]),
      pythonNote: "fly_count = fly_count + 1 means: work out fly_count + 1, then store the answer back in fly_count. Croak becomes print(), which shows text in the robot's output.",
    },
    {
      id: 11,
      stage: 3,
      title: "Long Jumps",
      task: "Jump over the water gaps and stop on the flower.",
      explain: [
        "A long jump moves the frog more than one pad at a time. The number says how many pads.",
        "The frog lands on the last pad of the jump, so it can jump over water. It can't jump over logs.",
      ],
      steps: [
        "Count from the frog to the next lily pad, including the pad it lands on.",
        "Add a long jump block and type in that number.",
        "Do the same for each gap until the frog is on the flower.",
        "Press Run.",
      ],
      hints: [
        "Count the pads to the next lily pad, including the one you land on.",
        "The jumps are 2, then 3, then 2.",
      ],
      layouts: [moat(["~~~", "~F~", "~~~", "~o~", "~~~", "~~~", "~o~", "~~~", "~S~"])],
      goal: END_ON_FLOWER,
      requires: ["long_jump"],
      toolbox: ["hop", "long_jump", "turn_left", "turn_right"],
      maxBlocks: 3,
      solution: A.program([A.longJump(2), A.longJump(3), A.longJump(2)]),
      pythonNote: "A long jump drives for hop_time * pads seconds. The robot works out how long to drive with maths.",
    },
    {
      id: 12,
      stage: 3,
      title: "Snail Shell",
      task: "Spiral out to the flower. Each side is one pad longer than the one before.",
      explain: [
        "The sides of this spiral are 1, 2, 3, 4 and 5 pads long. The number grows by 1 each time.",
        "A variable can grow too. Use the variable side to remember how long the next side is.",
        "You can drag a variable into a repeat block's number slot. Then the loop repeats as many times as the variable says.",
      ],
      steps: [
        "Start with 'set side to 1'.",
        "Add a repeat block that repeats 5 times, once for each side.",
        "Inside it, put another repeat block and drag the side variable into its number slot. Put a hop inside this one.",
        "Under the inner repeat (but still inside the outer one), add 'turn left' and then 'change side by 1'.",
        "Press Run and watch the sides grow.",
      ],
      hints: [
        "Set side to 1. Then repeat: hop 'side' times, turn left, change side by 1.",
        "Drag the side variable into the inner repeat's number slot.",
        "The spiral has 5 sides.",
      ],
      layouts: [moat(["~~~~~F~", "~~~~~o~", "~ooo~o~", "~o~S~o~", "~o~~~o~", "~ooooo~"])],
      goal: END_ON_FLOWER,
      requires: ["repeat", "change"],
      toolbox: ["hop", "turn_left", "turn_right", "repeat", "set", "change", "var", "math"],
      variables: ["side"],
      maxBlocks: 7,
      solution: A.program([
        A.set("side", 1),
        A.repeat(5, [A.repeat(A.v("side"), [A.hop()]), A.turnLeft(), A.change("side", 1)]),
      ]),
      pythonNote: "A loop inside a loop needs a second counter, so the inner one is called my_counter_2.",
    },
    {
      id: 13,
      stage: 3,
      title: "Fix the Frog: Forgetful Snail",
      task: "Fix the program so the frog spirals out to the flower.",
      explain: [
        "This program should make a growing spiral, but the frog keeps going round in tiny loops and falls in the water.",
        "The bug is about where a block is. A block inside a loop runs every time round the loop.",
      ],
      steps: [
        "Press Step and watch what happens to side each time round.",
        "Find the block that keeps setting side back to 1.",
        "Move that block so it runs only once, before the loop starts.",
        "Press Run to test.",
      ],
      hints: [
        "Where is side set back to 1?",
        "Setting a variable inside the loop resets it every time round. Set it once, before the loop.",
      ],
      layouts: [moat(["~F~~~~~", "~o~~~~~", "~o~ooo~", "~o~S~o~", "~o~~~o~", "~ooooo~"])],
      goal: END_ON_FLOWER,
      requires: ["repeat", "change"],
      toolbox: ["hop", "turn_left", "turn_right", "repeat", "set", "change", "var", "math"],
      variables: ["side"],
      maxBlocks: 7,
      starter: A.program([
        A.repeat(5, [A.set("side", 1), A.repeat(A.v("side"), [A.hop()]), A.turnRight(), A.change("side", 1)]),
      ]),
      solution: A.program([
        A.set("side", 1),
        A.repeat(5, [A.repeat(A.v("side"), [A.hop()]), A.turnRight(), A.change("side", 1)]),
      ]),
      pythonNote: "In Python the bug is easy to miss: side = 1 is indented inside the while loop, so it runs every time round.",
    },

    // ---------------- Stage 4: Sensing & conditions ----------------
    {
      id: 14,
      stage: 4,
      title: "How Far?",
      task: "Make the frog croak how far away the log is.",
      explain: [
        "The frog's eyes measure the distance straight ahead to the nearest log, or to the edge of the pond. A robot's ultrasonic sensor does the same thing.",
        "Distances are in millimetres (mm). One lily pad is 300 mm.",
        "The pond changes each time you press Run, so the log won't always be in the same place.",
      ],
      steps: [
        "Drag a croak block under ▶ when run.",
        "Drag the '👀 distance ahead (mm)' block into the croak block's slot.",
        "Press Run. The frog croaks the distance. Press Run again: the pond changes, and so does the number.",
      ],
      hints: [
        "Drag 'distance ahead' into the croak block's slot.",
        "You don't need to hop at all.",
      ],
      layouts: [
        ["~#~", "~o~", "~o~", "~S~"],
        ["~#~", "~o~", "~o~", "~o~", "~o~", "~S~"],
        ["~#~", "~o~", "~o~", "~o~", "~S~"],
      ],
      goal: { type: "end", croak: "distance" },
      requires: ["look"],
      toolbox: ["hop", "look", "croak", "text"],
      maxBlocks: 2,
      solution: A.program([A.croak(A.look())]),
      pythonNote: "my_robot.read_distance() reads the ultrasonic sensor. It gives the distance to the nearest object in millimetres.",
    },
    {
      id: 15,
      stage: 4,
      title: "Stop at the Log",
      task: "Hop until the log is right in front of the frog, so it stops on the flower.",
      explain: [
        "The log moves every time you press Run, so counting hops won't work. The frog has to look.",
        "'repeat while' keeps repeating while something is true. It checks before every repeat.",
        "When the log is on the very next pad, the distance ahead is 150 mm. When the log is further away, the distance is 450 mm or more.",
      ],
      steps: [
        "Drag a 'repeat while' block under ▶ when run.",
        "Put the compare block (the one with < and 300) into its slot.",
        "Drag 'distance ahead' into the left side of the compare block, and change < to >.",
        "Put a hop inside the loop. Now the frog hops while the log is more than 300 mm away.",
        "Press Run a few times to check it works on every pond.",
      ],
      hints: [
        "Use 'repeat while': keep hopping while the distance ahead is more than 300.",
        "One pad is 300 mm. When the log is on the next pad, the distance is 150 mm.",
      ],
      layouts: [
        ["~#~", "~F~", "~o~", "~o~", "~S~"],
        ["~#~", "~F~", "~o~", "~o~", "~o~", "~o~", "~S~"],
        ["~#~", "~F~", "~o~", "~S~"],
      ],
      goal: END_ON_FLOWER,
      requires: ["while", "look"],
      toolbox: ["hop", "while", "look", "compare"],
      maxBlocks: 4,
      solution: A.program([A.whileDo(A.compare(">", A.look(), 300), [A.hop()])]),
      pythonNote: "The while line reads the sensor every time round the loop. A robot can stop at the right distance from a wall the same way.",
    },
    {
      id: 16,
      stage: 4,
      title: "Misty Morning",
      task: "Wait for the mist to clear, then stop on the flower in front of the log.",
      explain: [
        "It's misty! While the mist is there, the frog's eyes can't see, and the distance reads -1.",
        "-1 isn't a real distance. It means 'no reading'. A robot's sensor also gives -1 when it can't get a reading.",
        "If the frog trusts a -1 reading it will make the wrong choice, so it should wait until it gets a real number.",
      ],
      steps: [
        "First, wait for the mist to clear: add a 'repeat while' block with 'distance ahead == -1' in its slot.",
        "Inside that loop, put 'wait 0.5 seconds'.",
        "Under that loop (not inside it), add a second 'repeat while' that hops while distance ahead > 300.",
        "Press Run. Watch the mist clear, and then the frog hop.",
      ],
      hints: [
        "First: repeat while distance ahead == -1, wait 0.5 seconds.",
        "Then: repeat while distance ahead > 300, hop.",
      ],
      layouts: [
        ["~#~", "~F~", "~o~", "~o~", "~o~", "~S~"],
        ["~#~", "~F~", "~o~", "~S~"],
        ["~#~", "~F~", "~o~", "~o~", "~o~", "~o~", "~o~", "~S~"],
      ],
      mist: 3,
      goal: END_ON_FLOWER,
      requires: ["while", "look", "wait"],
      toolbox: ["hop", "while", "look", "compare", "wait"],
      maxBlocks: 8,
      solution: A.program([
        A.whileDo(A.compare("==", A.look(), -1), [A.wait(0.5)]),
        A.whileDo(A.compare(">", A.look(), 300), [A.hop()]),
      ]),
      pythonNote: "read_distance() gives -1 when the sensor gets no echo. Robot programs often start with a loop like this, to wait until the sensor works.",
    },
    {
      id: 17,
      stage: 4,
      title: "Fix the Frog: Backwards Check",
      task: "Fix the condition so the frog hops to the flower.",
      explain: [
        "This program uses the frog's eyes, but the frog never moves.",
        "'repeat while' checks its condition before the first repeat. If the condition is false at the start, the blocks inside never run.",
        "< means 'is less than'. > means 'is greater than'.",
      ],
      steps: [
        "Read the condition out loud: 'repeat while the distance ahead is less than 300'.",
        "At the start the log is far away. Is the distance less than 300? So does the loop run?",
        "Change the sign so the frog hops while the log is far away.",
        "Press Run on a few ponds to check.",
      ],
      hints: [
        "When should the frog keep hopping: when the log is far away, or close?",
        "Swap < for >.",
      ],
      layouts: [
        ["~#~", "~F~", "~o~", "~o~", "~o~", "~S~"],
        ["~#~", "~F~", "~o~", "~o~", "~S~"],
        ["~#~", "~F~", "~o~", "~o~", "~o~", "~o~", "~S~"],
      ],
      goal: END_ON_FLOWER,
      requires: ["while", "look"],
      toolbox: ["hop", "while", "look", "compare"],
      maxBlocks: 4,
      starter: A.program([A.whileDo(A.compare("<", A.look(), 300), [A.hop()])]),
      solution: A.program([A.whileDo(A.compare(">", A.look(), 300), [A.hop()])]),
      pythonNote: "while checks its condition before the first time round. If it's False straight away, the loop body never runs at all.",
    },

    // ---------------- Stage 5: Decisions ----------------
    {
      id: 18,
      stage: 5,
      title: "Dodge",
      task: "Hop along the path, turning right whenever a log or the edge is close, until the frog reaches the flower.",
      explain: [
        "An 'if … else' block makes a choice. If the condition is true it runs the top blocks. Otherwise ('else') it runs the bottom blocks.",
        "Put the choice inside 'repeat forever' and the frog decides again before every move.",
        "The pond changes each time you press Run, so the frog must look before it hops.",
      ],
      steps: [
        "Drag 'repeat forever' under ▶ when run.",
        "Put an 'if … then … else' block inside it.",
        "Make the condition 'distance ahead < 300'.",
        "In the 'then' part put 'turn right'. In the 'else' part put 'hop'.",
        "Press Run a few times to test different ponds.",
      ],
      hints: [
        "If distance ahead < 300, turn right. Else, hop.",
        "Put the if / else block inside repeat forever.",
      ],
      layouts: [
        ["oooo", "o~~o", "o~~o", "S~~F"],
        ["oooooo", "o~~~~o", "o~~~~F", "S~~~~~"],
        ["#~~~~", "ooooo", "o~~~o", "o~~~F", "S~~~~"],
      ],
      goal: REACH_FLOWER,
      requires: ["forever", "if", "look"],
      toolbox: ["hop", "turn_left", "turn_right", "forever", "if", "if_else", "look", "compare"],
      maxBlocks: 6,
      solution: A.program([
        A.forever([A.ifDo(A.compare("<", A.look(), 300), [A.turnRight()], [A.hop()])]),
      ]),
      pythonNote: "if / else picks one of two paths every time round the loop. A robot can avoid obstacles the same way.",
    },
    {
      id: 19,
      stage: 5,
      title: "Misty Logs",
      task: "Dodge the logs to the flower, even when patches of mist make the eyes read -1.",
      explain: [
        "Some lily pads have mist on them. On a misty pad the eyes read -1.",
        "-1 is less than 300, so a frog that only checks 'distance < 300' thinks a log is close and turns when it shouldn't.",
        "'and' joins two conditions, and both must be true. The frog should only turn when the reading is real (not -1) and close (less than 300).",
      ],
      steps: [
        "Inside 'repeat forever', first add 'set distance to distance ahead'. This saves the reading so you can check it twice.",
        "Add an 'if … else' block.",
        "Build the condition 'distance != -1' and 'distance < 300', joined by an 'and' block. (!= means 'is not equal to'.)",
        "Then: turn right. Else: hop.",
        "Press Run a few times.",
      ],
      hints: [
        "Set distance to 'distance ahead' first, so you only look once each time round.",
        "If distance != -1 and distance < 300, turn right. Else, hop.",
      ],
      layouts: [
        ["oooo", "m~~o", "o~~m", "S~~F"],
        ["oooooo", "o~~~~m", "o~~~~o", "m~~~~F", "S~~~~~"],
        ["#~~~~", "omooo", "o~~~o", "o~~~F", "S~~~~"],
      ],
      goal: REACH_FLOWER,
      requires: ["forever", "if", "set"],
      toolbox: ["hop", "turn_left", "turn_right", "forever", "if", "if_else", "look", "compare", "logic", "not", "set", "var"],
      variables: ["distance"],
      maxBlocks: 11,
      solution: A.program([
        A.forever([
          A.set("distance", A.look()),
          A.ifDo(
            A.and(A.compare("!=", A.v("distance"), -1), A.compare("<", A.v("distance"), 300)),
            [A.turnRight()],
            [A.hop()],
          ),
        ]),
      ]),
      pythonNote: "if distance != -1 and distance < 300: checks both things. Both parts must be True for the robot to turn.",
    },

    // ---------------- Stage 6: Functions ----------------
    {
      id: 20,
      stage: 6,
      title: "What's in a Hop?",
      task: "Build your own hop, then use it to get to the flower.",
      explain: [
        "There's no hop block in this level. You'll make your own using a function.",
        "A function is a group of blocks with a name. Once you've made it, 'call hop' runs all of its blocks.",
        "To hop, the frog kicks its legs (starts moving), waits while it moves, then stops. Kicking for 1 second moves it 1 pad.",
      ],
      steps: [
        "Find the 'define function hop' block. Inside it put: kick legs (200, 200), then wait 1 second, then stop.",
        "Under ▶ when run, use 'call hop' to make the frog hop. Use repeat blocks to hop more than once.",
        "Add a turn where the path bends.",
        "Press Run.",
      ],
      hints: [
        "Inside define function hop: kick legs (200, 200), wait 1, stop.",
        "Under ▶ when run: repeat 3 times 'call hop', turn right, then repeat 3 times 'call hop'.",
      ],
      layouts: [moat(["~~~~~", "oooF~", "o~~~~", "o~~~~", "S~~~~"])],
      goal: END_ON_FLOWER,
      requires: ["def", "call"],
      toolbox: ["def", "call", "kick", "wait", "stop", "turn_left", "turn_right", "repeat"],
      maxBlocks: 9,
      starter: A.program([], { hop: [] }),
      solution: A.program(
        [A.repeat(3, [A.call("hop")]), A.turnRight(), A.repeat(3, [A.call("hop")])],
        { hop: [A.kick(200, 200), A.wait(1), A.stop()] },
      ),
      showSetup: true,
      pythonNote: "Your hop() holds the same three lines every hop block wrote: drive_forward, hold_state, brake. Putting them in a function means you write them once and call them by name.",
    },

    // ---------------- Stage 7: Algorithms ----------------
    {
      id: 21,
      stage: 7,
      title: "Find the Way",
      task: "Follow a winding path to the flower. The path changes every time you press Run.",
      explain: [
        "The frog can only see straight ahead. When the way ahead is blocked, it has to turn and look somewhere else.",
        "If it turns right and that way is blocked too, the path must go left. Turning left twice points the frog the other way.",
      ],
      steps: [
        "Use 'repeat forever' with an 'if … else' inside.",
        "If the distance ahead is more than 300, hop.",
        "Else: turn right, then check again. If the distance ahead is now less than 300, turn left twice.",
        "Press Run on several ponds. Use Step if the frog gets stuck.",
      ],
      hints: [
        "If the way ahead is clear (> 300), hop. Otherwise turn right and look again.",
        "If it's still blocked after turning right, the way must be left: turn left twice.",
        "Try making a function for the 'find a new way' part.",
      ],
      layouts: [
        ["##ooF", "##o##", "ooo##", "o####", "S####"],
        ["Fo###", "#o###", "#oooo", "####o", "####S"],
        ["ooo###", "o#o###", "o#oooF", "o#####", "S#####"],
      ],
      goal: REACH_FLOWER,
      requires: ["forever", "if", "look"],
      toolbox: ["hop", "turn_left", "turn_right", "forever", "while", "if", "if_else", "look", "compare", "def", "call"],
      maxBlocks: 11,
      solution: A.program([
        A.forever([
          A.ifDo(
            A.compare(">", A.look(), 300),
            [A.hop()],
            [A.turnRight(), A.ifDo(A.compare("<", A.look(), 300), [A.turnLeft(), A.turnLeft()])],
          ),
        ]),
      ]),
      showSetup: true,
      pythonNote: "if inside else is nested: count the indents to see which block each line belongs to.",
    },
    {
      id: 22,
      stage: 7,
      title: "Eat Every Fly",
      task: "Visit every pad of the maze and eat every fly. It must work on every maze.",
      explain: [
        "This is a real maze-solving trick called the right-hand rule: keep a wall on your right and you'll visit every part of the maze.",
        "Before each hop, the frog tries turning right. If that way is blocked, it keeps turning left until the way ahead is clear.",
      ],
      steps: [
        "Use 'repeat forever'.",
        "Inside it, first turn right.",
        "Then add 'repeat while distance ahead < 300', with 'turn left' inside it.",
        "Then hop.",
        "Press Run on all the mazes.",
      ],
      hints: [
        "Right-hand rule: always try to turn right first.",
        "Each time round: turn right; while the way ahead is blocked, turn left; then hop.",
      ],
      layouts: [
        ["*****", "*#*#*", "*#*#*", "*#*#*", "S#*#*"],
        ["*****", "####*", "*****", "*####", "S****"],
        ["*#*#*", "*****", "*#*#*", "*###*", "*###S"],
      ],
      goal: { type: "reach", allFlies: true },
      requires: ["forever", "look"],
      toolbox: ["hop", "turn_left", "turn_right", "forever", "while", "if", "if_else", "look", "compare", "def", "call"],
      maxBlocks: 7,
      maxSteps: 3000,
      solution: A.program([
        A.forever([
          A.turnRight(),
          A.whileDo(A.compare("<", A.look(), 300), [A.turnLeft()]),
          A.hop(),
        ]),
      ]),
      showSetup: true,
      pythonNote: "This is a real maze-solving algorithm. A robot with only a forward sensor can cover a maze the same way.",
    },
  ];

  const byId = new Map(LEVELS.map((l) => [l.id, l]));

  // What students call each required structure (the words on the block)
  const BLOCK_NAMES = {
    repeat: "repeat … times",
    forever: "repeat forever",
    while: "repeat while",
    if: "if … then",
    look: "distance ahead",
    set: "set … to",
    change: "change … by",
    long_jump: "long jump",
    def: "define function",
    call: "call",
    wait: "wait",
    croak: "croak",
  };
  const blockName = (type) => BLOCK_NAMES[type] || type;

  /**
   * Required structures that didn't run (empty when the level may be completed).
   * @param {object} level
   * @param {Set<string>|Array<string>} typesRun the run result's typesRun: only
   *   blocks that actually ran count, so a loop tacked on after the win, or a
   *   function nobody calls, doesn't meet the rule.
   */
  function missingRequired(level, typesRun) {
    const ran = new Set(typesRun);
    return (level.requires || []).filter((type) => !ran.has(type));
  }

  /** "'a'", "'a' and 'b'", "'a', 'b' and 'c'" */
  function listBlocks(types) {
    const names = types.map((t) => `'${blockName(t)}'`);
    return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0] || "";
  }

  // ★ any win · ★★ within maxBlocks + STAR_SLACK · ★★★ within maxBlocks. Hints never cost stars.
  const STAR_SLACK = 2;
  const starTargets = (level) => ({ three: level.maxBlocks, two: level.maxBlocks + STAR_SLACK });
  function starsFor(level, blockCount) {
    const t = starTargets(level);
    if (blockCount <= t.three) return 3;
    if (blockCount <= t.two) return 2;
    return 1;
  }

  return {
    STAGES,
    LEVELS,
    STAR_SLACK,
    blockName,
    missingRequired,
    listBlocks,
    starTargets,
    starsFor,
    get: (id) => byId.get(Number(id)),
    stage: (id) => STAGES.find((s) => s.id === Number(id)),
    inStage: (stageId) => LEVELS.filter((l) => l.stage === Number(stageId)),
    next: (id) => LEVELS[LEVELS.findIndex((l) => l.id === Number(id)) + 1] || null,
    prev: (id) => LEVELS[LEVELS.findIndex((l) => l.id === Number(id)) - 1] || null,
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = FrogLevels;
}
