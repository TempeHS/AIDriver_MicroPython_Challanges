/**
 * Frog Hop - levels
 *
 * Layout characters (see pond.js):
 *   ~ water  o pad  # log  F flower  * fly  S start  Z start + flower  m mist pad
 *
 * Level fields:
 *   id, stage, title, intro, hints[], dir (start direction, default "N"),
 *   layouts[][]   one layout, or several that the program must ALL solve
 *   goal          { type: "reach" | "end", flower, allFlies, croak: "flies" | "distance" }
 *                 reach: win the moment the goal is met; end: checked when the program ends
 *   toolbox[]     block keys (see blocks.js); the start block is always there
 *   maxBlocks     block limit for ★★ (numbers and text are free)
 *   starter       program loaded on a fresh start ("Fix the Frog" levels)
 *   solution      reference program (tests check it wins on every layout)
 *   mist          looks that return -1 at the start ("morning mist")
 *   requires[]    node types the program must use (e.g. "def")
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

  const MOVES = ["hop", "turn_left", "turn_right"];
  const REACH_FLOWER = { type: "reach", flower: true };
  const END_ON_FLOWER = { type: "end", flower: true };

  const LEVELS = [
    // ---------------- Stage 1: Sequencing ----------------
    {
      id: 1,
      stage: 1,
      title: "First Hop",
      intro: "Drag hop blocks under ▶ when run to get the frog to the flower, then press Run.",
      hints: [
        "Count the pads between the frog and the flower.",
        "Each hop block moves the frog one pad forward.",
      ],
      layouts: [["~F~", "~o~", "~o~", "~S~"]],
      goal: REACH_FLOWER,
      toolbox: ["hop"],
      maxBlocks: 3,
      solution: A.program([A.hop(), A.hop(), A.hop()]),
      pythonNote: "Each hop block becomes three lines of AIDriver code: drive_forward starts both wheels, hold_state waits hop_time seconds while the robot moves, and brake stops it.",
    },
    {
      id: 2,
      stage: 1,
      title: "Round the Corner",
      intro: "Turn blocks spin the frog a quarter turn without moving it. Get round the corner.",
      hints: [
        "Turns are the frog's left and right, not yours. Look at which way it faces.",
        "Hop up two pads, then turn right.",
      ],
      layouts: [["~~~~~", "~ooF~", "~o~~~", "~S~~~"]],
      goal: REACH_FLOWER,
      toolbox: MOVES,
      maxBlocks: 5,
      solution: A.program([A.hop(), A.hop(), A.turnRight(), A.hop(), A.hop()]),
      pythonNote: "A turn is also three lines: rotate_right (or rotate_left) spins the robot on the spot, hold_state waits turn_time seconds, then brake stops it.",
    },
    {
      id: 3,
      stage: 1,
      title: "Zig-Zag",
      intro: "Plan the whole path before you press Run.",
      hints: [
        "The path goes: 2 pads up, turn, 2 pads, turn ... Spot the pattern.",
        "The turns go right, left, right, left.",
      ],
      layouts: [["~~~~F", "~~~~o", "~~ooo", "~~o~~", "ooo~~", "o~~~~", "S~~~~"]],
      goal: REACH_FLOWER,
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
      intro: "A log blocks the way to the flower, so the frog has to go round it. This program tries, but it bonks into the log. Press Step to run it one block at a time and find the bug.",
      hints: [
        "Watch where the frog is when it bonks. Is it past the log yet?",
        "Going up the side of the log takes 2 hops, not 1.",
      ],
      layouts: [["~~F~~", "~~oo~", "~~#o~", "~~oo~", "~~S~~"]],
      goal: REACH_FLOWER,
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
      intro: "That's a lot of hops! A repeat block runs the blocks inside it again and again.",
      hints: [
        "Put one hop inside a repeat block.",
        "Count the hops: 8.",
      ],
      layouts: [["~F~", "~o~", "~o~", "~o~", "~o~", "~o~", "~o~", "~o~", "~S~"]],
      goal: REACH_FLOWER,
      toolbox: ["hop", "repeat"],
      maxBlocks: 2,
      solution: A.program([A.repeat(8, [A.hop()])]),
      pythonNote: "Python has no 'repeat 8 times', so the robot code counts: my_counter starts at 0 and goes up by 1 each time, while it is less than 8.",
    },
    {
      id: 6,
      stage: 2,
      title: "Pond Square",
      intro: "Eat every fly and get back to the flower you started on. Use a repeat block.",
      hints: [
        "One side of the square is 3 hops and a turn.",
        "Repeat that 4 times. Your robot drives a square the same way in Challenge 4.",
      ],
      layouts: [["~~~~~~", "~****~", "~*~~*~", "~*~~*~", "~Z***~", "~~~~~~"]],
      goal: { type: "end", flower: true, allFlies: true },
      toolbox: ["hop", "turn_left", "turn_right", "repeat"],
      maxBlocks: 5,
      solution: A.program([A.repeat(4, [A.hop(), A.hop(), A.hop(), A.turnRight()])]),
      pythonNote: "Everything indented under the while line is inside the loop. Python uses indentation instead of the block's C shape.",
    },
    {
      id: 7,
      stage: 2,
      title: "Stairs",
      intro: "Find the pattern in the steps, then repeat it.",
      hints: [
        "One stair is: hop, turn right, hop, turn left.",
        "There are 4 stairs.",
      ],
      layouts: [["~~~oF", "~~oo~", "~oo~~", "oo~~~", "S~~~~"]],
      goal: REACH_FLOWER,
      toolbox: ["hop", "turn_left", "turn_right", "repeat"],
      maxBlocks: 5,
      solution: A.program([A.repeat(4, [A.hop(), A.turnRight(), A.hop(), A.turnLeft()])]),
      pythonNote: "Everything for one stair is indented under the while line, so it repeats. The my_counter = my_counter + 1 line at the end counts each time round.",
    },
    {
      id: 8,
      stage: 2,
      title: "Keep Hopping",
      intro: "No counting this time: repeat forever keeps going until the frog reaches the flower.",
      hints: [
        "Find the pattern: 2 hops, turn right, 2 hops, turn left.",
        "Put the pattern inside repeat forever.",
      ],
      layouts: [["~~~~~~F", "~~~~~~o", "~~~~ooo", "~~~~o~~", "~~ooo~~", "~~o~~~~", "ooo~~~~", "o~~~~~~", "S~~~~~~"]],
      goal: REACH_FLOWER,
      toolbox: ["hop", "turn_left", "turn_right", "forever"],
      maxBlocks: 7,
      solution: A.program([
        A.forever([A.hop(), A.hop(), A.turnRight(), A.hop(), A.hop(), A.turnLeft()]),
      ]),
      pythonNote: "while True: repeats forever. Here the level stops it at the flower, but on the real robot a while True loop never stops by itself. That's why every challenge program has one: the robot keeps running.",
    },
    {
      id: 9,
      stage: 2,
      title: "Fix the Frog: One Too Many",
      intro: "The frog should stop on the flower, but it keeps going. Fix the loop.",
      hints: [
        "How many hops does the frog need? How many does the loop do?",
        "2 hops each time × how many times = 6 hops?",
      ],
      layouts: [["~~~", "~F~", "~o~", "~o~", "~o~", "~o~", "~o~", "~S~"]],
      goal: END_ON_FLOWER,
      toolbox: ["hop", "turn_left", "turn_right", "repeat"],
      maxBlocks: 3,
      starter: A.program([A.repeat(4, [A.hop(), A.hop()])]),
      solution: A.program([A.repeat(3, [A.hop(), A.hop()])]),
      pythonNote: "Off-by-one bugs (one loop too many or too few) are very common. Check the number in the while line: while my_counter < 3 runs for 0, 1 and 2.",
    },

    // ---------------- Stage 3: Variables & maths ----------------
    {
      id: 10,
      stage: 3,
      title: "Fly Counter",
      intro: "A variable is a named box that stores a number. Count each fly the frog eats, then croak the total.",
      hints: [
        "Add 'change fly_count by 1' inside the loop, after the hop.",
        "After the loop, croak fly_count. Drag the fly_count block into the croak slot.",
      ],
      layouts: [["~~~", "~*~", "~*~", "~*~", "~*~", "~*~", "~*~", "~S~"]],
      goal: { type: "end", allFlies: true, croak: "flies" },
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
      intro: "Some gaps are too wide for a hop. A long jump goes as many pads as the number says, and lands on the last one.",
      hints: [
        "Count the pads to the next lily pad, including the one you land on.",
        "The jumps are 2, then 3, then 2.",
      ],
      layouts: [["~~~", "~F~", "~~~", "~o~", "~~~", "~~~", "~o~", "~~~", "~S~"]],
      goal: REACH_FLOWER,
      toolbox: ["hop", "long_jump", "turn_left", "turn_right"],
      maxBlocks: 3,
      solution: A.program([A.longJump(2), A.longJump(3), A.longJump(2)]),
      pythonNote: "A long jump drives for hop_time * pads seconds. The robot works out how long to drive with maths, the same way you'll time a circle in Challenge 2.",
    },
    {
      id: 12,
      stage: 3,
      title: "Snail Shell",
      intro: "Each side of the spiral is one pad longer than the last. Use a variable that grows.",
      hints: [
        "Set side to 1. Then repeat: hop 'side' times, turn left, change side by 1.",
        "Drag the side variable into the inner repeat's number slot.",
        "The spiral has 5 sides.",
      ],
      layouts: [["~~~~~F~", "~~~~~o~", "~ooo~o~", "~o~S~o~", "~o~~~o~", "~ooooo~"]],
      goal: REACH_FLOWER,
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
      intro: "The frog should spiral out, but it keeps doing tiny loops. Step through and watch side.",
      hints: [
        "Where is side set back to 1?",
        "Setting a variable inside the loop resets it every time round. Set it once, before the loop.",
      ],
      layouts: [["~F~~~~~", "~o~~~~~", "~o~ooo~", "~o~S~o~", "~o~~~o~", "~ooooo~"]],
      goal: REACH_FLOWER,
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
      intro: "The frog's eyes measure how far away the next log is, in mm, like the robot's ultrasonic sensor. Croak the distance. The pond changes every run!",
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
      toolbox: ["hop", "look", "croak", "text"],
      maxBlocks: 2,
      solution: A.program([A.croak(A.look())]),
      pythonNote: "my_robot.read_distance() reads the ultrasonic sensor. It gives the distance to the nearest object in millimetres.",
    },
    {
      id: 15,
      stage: 4,
      title: "Stop at the Log",
      intro: "Stop on the flower, right in front of the log. The log moves every run, so counting hops won't work.",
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
      toolbox: ["hop", "while", "look", "compare"],
      maxBlocks: 4,
      solution: A.program([A.whileDo(A.compare(">", A.look(), 300), [A.hop()])]),
      pythonNote: "The while line reads the sensor every time round the loop. This is how your robot stops at the right distance in Challenge 3.",
    },
    {
      id: 16,
      stage: 4,
      title: "Misty Morning",
      intro: "Mist! The frog's eyes say -1 until the mist clears. Wait until they work, then stop at the log.",
      hints: [
        "First: repeat while distance ahead == -1, wait 0.5 seconds.",
        "Then do what you did in Stop at the Log.",
      ],
      layouts: [
        ["~#~", "~F~", "~o~", "~o~", "~o~", "~S~"],
        ["~#~", "~F~", "~o~", "~S~"],
        ["~#~", "~F~", "~o~", "~o~", "~o~", "~o~", "~o~", "~S~"],
      ],
      mist: 3,
      goal: END_ON_FLOWER,
      toolbox: ["hop", "while", "look", "compare", "wait"],
      maxBlocks: 8,
      solution: A.program([
        A.whileDo(A.compare("==", A.look(), -1), [A.wait(0.5)]),
        A.whileDo(A.compare(">", A.look(), 300), [A.hop()]),
      ]),
      pythonNote: "read_distance() gives -1 when the sensor gets no echo. Challenges 0 and 3 start with this same while loop to wait for the sensor.",
    },
    {
      id: 17,
      stage: 4,
      title: "Fix the Frog: Backwards Check",
      intro: "The frog doesn't move at all. Find the bug in the condition.",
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
      intro: "Hop until a log or the edge is close, then turn right. Use if / else inside repeat forever. The pond changes every run!",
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
      toolbox: ["hop", "turn_left", "turn_right", "forever", "if", "if_else", "look", "compare"],
      maxBlocks: 6,
      solution: A.program([
        A.forever([A.ifDo(A.compare("<", A.look(), 300), [A.turnRight()], [A.hop()])]),
      ]),
      pythonNote: "if / else picks one of two paths every time round the loop. Your robot avoids obstacles this way in Challenge 5.",
    },
    {
      id: 19,
      stage: 5,
      title: "Misty Logs",
      intro: "Mist patches make the frog's eyes read -1. A frog that turns on -1 gets lost. Only turn when the reading is real AND close.",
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
      pythonNote: "if distance != -1 and distance < 300: is exactly the check in Challenge 5. Both parts must be True for the robot to turn.",
    },

    // ---------------- Stage 6: Functions ----------------
    {
      id: 20,
      stage: 6,
      title: "What's in a Hop?",
      intro: "There's no hop block here! Build your own: in 'define function hop', kick the legs, wait 1 second, then stop. Then call hop.",
      hints: [
        "Inside define function hop: kick legs (200, 200), wait 1, stop.",
        "Under ▶ when run: repeat 3 times 'call hop', turn right, then repeat 3 times 'call hop'.",
      ],
      layouts: [["~~~~~", "oooF~", "o~~~~", "o~~~~", "S~~~~"]],
      goal: REACH_FLOWER,
      toolbox: ["def", "call", "kick", "wait", "stop", "turn_left", "turn_right", "repeat"],
      requires: ["def"],
      maxBlocks: 9,
      starter: A.program([], { hop: [] }),
      solution: A.program(
        [A.repeat(3, [A.call("hop")]), A.turnRight(), A.repeat(3, [A.call("hop")])],
        { hop: [A.kick(200, 200), A.wait(1), A.stop()] },
      ),
      showSetup: true,
      pythonNote: "Your hop() holds the same three lines every hop block wrote: drive_forward, hold_state, brake. Putting them in a function means you write them once and call them by name. Challenge 5's starter code builds its moves as functions like this.",
    },

    // ---------------- Stage 7: Algorithms ----------------
    {
      id: 21,
      stage: 7,
      title: "Find the Way",
      intro: "A winding path that changes every run. The frog can only look straight ahead. When it's blocked, it has to turn to look the other ways.",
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
      intro: "Visit every pad of the maze and eat every fly, on any maze. Tip: keep a log on your right and you'll walk the whole maze.",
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
      pythonNote: "This is a real maze-solving algorithm. Challenge 6 asks your robot to cover a maze the same way, with only its forward sensor.",
    },
  ];

  const byId = new Map(LEVELS.map((l) => [l.id, l]));

  return {
    STAGES,
    LEVELS,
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
