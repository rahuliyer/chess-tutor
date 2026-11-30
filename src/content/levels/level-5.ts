import type { LevelDef } from "../types";

export const LEVEL_5: LevelDef = {
  id: 5,
  slug: "level-5-essential-endgames",
  orderIndex: 5,
  title: "Essential Endgames",
  eloMin: 1200,
  eloMax: 1300,
  description:
    "Convert winning advantages and hold tricky draws by mastering King activity, opposition, key squares, the Rule of the Square, and Lucena/Philidor rook endgames.",
  objectives: [
    "Activate the king immediately when queens leave the board and seize direct opposition",
    "Use Key Squares and the Rule of the Square to evaluate King + Pawn endgames at a glance",
    "Apply Lucena ('building a bridge') and Philidor (3rd-rank defense) techniques in rook endgames",
  ],
  masteryCriteria: {
    minPuzzleAccuracy: 0.75,
    minPuzzlesAttempted: 8,
    requireSparringWin: true,
  },
  sparringConfig: {
    targetElo: 1250,
    coachFocus:
      "King activity, seizing opposition, pushing passed pawns accurately, and cutting off the enemy king with rooks.",
    thematicPositions: [
      {
        name: "King + Pawn Endgame",
        fen: "8/5k2/8/4PK2/8/8/8/8 w - - 0 1",
        playerColor: "w",
        focus: "Use your king ahead of the pawn to seize key squares and promote.",
      },
      {
        name: "Rook + Pawn Endgame",
        fen: "3k4/R7/8/3PK3/8/8/8/4r3 w - - 0 1",
        playerColor: "w",
        focus: "Activate your king and rook to escort the passed d-pawn.",
      },
    ],
  },
  lessons: [
    {
      id: "l5-opposition",
      levelId: 5,
      orderIndex: 1,
      slug: "king-activity-and-opposition",
      title: "King Activity & Opposition",
      summary:
        "In the endgame, your king transforms from a liability into a fighting piece. Master direct opposition to outflank the opponent.",
      estimatedMinutes: 6,
      steps: [
        {
          id: "l5-opp-1",
          type: "explain",
          title: "What Is Direct Opposition?",
          instruction:
            "When two kings face each other with exactly one square between them, the player who does NOT have to move holds the opposition — forcing the opponent's king to step aside.",
          fen: "4k3/8/4K3/4P3/8/8/8/8 w - - 0 1",
          orientation: "white",
          arrows: [
            { orig: "e6", dest: "d7", brush: "green" },
            { orig: "e6", dest: "f7", brush: "blue" },
          ],
          explanation:
            "Put your king IN FRONT of your pawn! When your king reaches the 6th rank in front of the pawn, you win regardless of whose turn it is.",
        },
        {
          id: "l5-opp-2",
          type: "find_best",
          title: "Step in Front of the Pawn",
          instruction:
            "Don't blindly push the pawn yet! Walk your king ahead of the pawn onto the key square to force promotion.",
          fen: "4k3/8/8/3PK3/8/8/8/8 w - - 0 1",
          orientation: "white",
          expectedMoves: ["e5d6", "e5e6"],
          wrongMoveHint:
            "Bring your king forward ahead of the pawn (Kd6 or Ke6) instead of pushing d6 immediately!",
          successMessage:
            "Spot on! Putting your king in front of the pawn guarantees control of the promotion square.",
          explanation:
            "Pushing d6? allows Kd7 and draws — advancing the king first wins cleanly.",
        },
        {
          id: "l5-opp-3",
          type: "quiz",
          title: "The Golden Rule of King + Pawn vs. King",
          instruction:
            "When trying to promote a single non-rook pawn against a lone enemy king, where does your king belong?",
          fen: "8/4k3/8/4P3/4K3/8/8/8 w - - 0 1",
          orientation: "white",
          quizOptions: [
            "In front of the pawn to clear the path and control the key squares",
            "Directly behind the pawn so the pawn shields the king",
            "In the corner away from the pawn",
            "Two files away on the opposite wing",
          ],
          correctOptionIndex: 0,
          explanation:
            "King in front of the pawn is the single most important principle in pawn endgames.",
        },
      ],
    },
    {
      id: "l5-rule-of-square",
      levelId: 5,
      orderIndex: 2,
      slug: "key-squares-and-rule-of-the-square",
      title: "Key Squares & the Rule of the Square",
      summary:
        "Calculate instantly whether a distant king can catch a runaway passed pawn without counting every single move.",
      estimatedMinutes: 5,
      steps: [
        {
          id: "l5-ros-1",
          type: "explain",
          title: "The Rule of the Square",
          instruction:
            "Draw a mental square from the pawn to its promotion square (e.g., h4 to h8 is 4 squares, so the square spans h4-h8-d8-d4). If the defending king can step INSIDE that square on its turn, it catches the pawn!",
          fen: "8/8/8/8/1k5P/8/8/6K1 w - - 0 1",
          orientation: "white",
          arrows: [
            { orig: "h4", dest: "h8", brush: "green" },
            { orig: "h4", dest: "d8", brush: "blue" },
          ],
          explanation:
            "Here Black's king is on b4 — far outside the h4-h8-d8-d4 square — so pushing h5 runs straight to a new Queen!",
        },
        {
          id: "l5-ros-2",
          type: "find_best",
          title: "Run the Unstoppable Pawn",
          instruction:
            "Black's king is outside the square! Push your passed pawn immediately before the king gets closer.",
          fen: "8/8/8/8/1k5P/8/8/6K1 w - - 0 1",
          orientation: "white",
          expectedMoves: ["h4h5"],
          wrongMoveHint:
            "Push your h4 pawn right now — Black's king on b4 can never catch it!",
          successMessage:
            "Unstoppable! After 1. h5 Kc5 2. h6 Kd6 3. h7 Ke7 4. h8=Q, White promotes cleanly.",
          explanation:
            "Checking the Rule of the Square saves huge amounts of calculation time in practical endgames.",
        },
        {
          id: "l5-ros-3",
          type: "find_best",
          title: "Step Inside the Square to Save the Draw",
          instruction:
            "White's a5 pawn has a 4x4 square from a5-d5-d8-a8. Your Black king on e5 is just outside it — step directly into the square to catch the pawn in time!",
          fen: "8/8/8/P3k3/8/8/8/6K1 b - - 0 1",
          orientation: "black",
          expectedMoves: ["e5d6", "e5d5"],
          wrongMoveHint:
            "Step onto the d-file (Kd6 or Kd5) to enter the a5-d5-d8-a8 square immediately!",
          successMessage:
            "Saved! Stepping into the square (1... Kd6 2. a6 Kc6 3. a7 Kb7) catches the a-pawn cleanly for a draw.",
          explanation:
            "Kings move diagonally as fast as orthogonally — stepping into the d-file enters the pawn's square just in time.",
        },
      ],
    },
    {
      id: "l5-rook-endgames",
      levelId: 5,
      orderIndex: 3,
      slug: "lucena-and-philidor-rook-endgames",
      title: "Lucena & Philidor Rook Endgames",
      summary:
        "Learn the two most important positions in all of rook endgames: building the Lucena bridge to win, and using the Philidor 3rd-rank defense to draw.",
      estimatedMinutes: 6,
      steps: [
        {
          id: "l5-re-1",
          type: "explain",
          title: "The Lucena Position ('Building a Bridge')",
          instruction:
            "Your pawn is on the 7th rank with your king right in front of it, while Black's king is cut off. Push Black's king away and bring your rook to the 4th rank to shield checks so your king steps out cleanly!",
          fen: "4K1k1/4P3/8/8/8/8/1r6/5R2 w - - 0 1",
          orientation: "white",
          arrows: [
            { orig: "f1", dest: "f4", brush: "green" },
            { orig: "f4", dest: "e4", brush: "blue" },
          ],
          explanation:
            "When White's rook reaches the 4th rank, it blocks vertical rook checks so the pawn promotes!",
        },
        {
          id: "l5-re-2",
          type: "find_best",
          title: "Cut Off the Enemy King",
          instruction:
            "Before advancing your pawn in a rook endgame, keep your king and rook active! Step your king forward to support the passed pawn and threaten Ra8#.",
          fen: "3k4/R7/8/3PK3/8/8/8/4r3 w - - 0 1",
          orientation: "white",
          expectedMoves: ["e5d6"],
          wrongMoveHint:
            "Step your king forward to d6 (not backward!) to support the d-pawn and threaten Ra8#!",
          successMessage:
            "Powerful! Kd6 steps out of check while threatening Ra8# and advancing toward promotion.",
          explanation:
            "In rook endgames, an active king marching forward with mating threats is worth multiple pawns.",
        },
        {
          id: "l5-re-3",
          type: "quiz",
          title: "The Philidor Defense (Drawing Down a Pawn)",
          instruction:
            "When defending a Rook + Pawn endgame down a pawn, where should you place your defending rook BEFORE the enemy pawn reaches your 3rd rank (the 6th rank for White)?",
          fen: "4k3/8/4K3/4P3/8/1r6/8/4R3 b - - 0 1",
          orientation: "black",
          quizOptions: [
            "On the 6th rank (your 3rd rank) to keep the enemy king out — then drop to the back rank to give checks from behind once the pawn advances",
            "Passively on your own 1st rank from move one",
            "Directly in front of the enemy pawn",
            "Trade rooks immediately into a lost King + Pawn endgame",
          ],
          correctOptionIndex: 0,
          explanation:
            "Philidor's 3rd-rank defense is the #1 drawing technique in chess: stop the enemy king from crossing the 6th rank, and as soon as the pawn pushes to the 6th, swing your rook behind the enemy king for endless checks!",
        },
      ],
    },
  ],
  puzzles: [
    {
      id: "p5-1",
      levelId: 5,
      title: "Outrun the King (Exact Rule of the Square)",
      fen: "8/8/8/8/2k4P/8/8/6K1 w - - 0 1",
      solutionMoves: ["h4h5"],
      rating: 1200,
      motifs: ["rule_of_the_square", "passed_pawn"],
      explanation: "h5! Black's king on c4 is one step outside the square — any delay allows Kd5 catching the pawn!",
      goal: "win",
    },
    {
      id: "p5-2",
      levelId: 5,
      title: "Opposition Breakthrough: Take the Key Square",
      fen: "8/8/2k5/8/1K6/2P5/8/8 w - - 0 1",
      solutionMoves: ["b4c4"],
      rating: 1220,
      motifs: ["opposition", "key_squares"],
      explanation: "Kc4! The ONLY winning move — it seizes direct opposition in front of the c-pawn so White's king can outflank and promote!",
      goal: "win",
    },
    {
      id: "p5-3",
      levelId: 5,
      title: "Pin the Defending Rook on the 8th Rank",
      fen: "1r4k1/1P6/8/8/8/8/6K1/R7 w - - 0 1",
      solutionMoves: ["a1a8"],
      rating: 1250,
      motifs: ["rook_endgame", "pin", "promotion"],
      explanation: "Ra8! Pins Black's b8 rook so Rxa8 loses to bxa8=Q+, winning a full rook cleanly!",
      goal: "win",
    },
    {
      id: "p5-4",
      levelId: 5,
      title: "Underpromotion Knight Fork",
      fen: "8/2q1P1kp/8/8/8/8/6PP/7K w - - 0 1",
      solutionMoves: ["e7e8n"],
      rating: 1280,
      motifs: ["underpromotion", "fork"],
      explanation: "e8=N+! Underpromoting to a knight forks Black's king on g7 and queen on c7 — whereas e8=Q?? blunders Qc1+ mating!",
      goal: "win",
    },
    {
      id: "p5-5",
      levelId: 5,
      title: "Pawn Breakthrough",
      fen: "8/5ppp/8/5PPP/8/8/8/4K1k1 w - - 0 1",
      solutionMoves: ["g5g6"],
      rating: 1290,
      motifs: ["pawn_breakthrough", "endgame"],
      explanation: "g6! The classic 3-on-3 pawn breakthrough guarantees an unstoppable passed pawn.",
      goal: "win",
    },
    {
      id: "p5-6",
      levelId: 5,
      title: "Rook Endgame Checkmate Pattern",
      fen: "6k1/5p1p/5KP1/8/8/8/r7/4R3 w - - 0 1",
      solutionMoves: ["e1e8"],
      rating: 1240,
      motifs: ["rook_endgame", "king_activity", "mate_in_1"],
      explanation: "Re8#! An active king on f6 turns a rook endgame into an instant back-rank checkmate.",
      goal: "mate",
    },
    {
      id: "p5-7",
      levelId: 5,
      title: "Skewer the Rook Along the 3rd Rank",
      fen: "8/8/8/8/8/r2k4/8/4K2R w - - 0 1",
      solutionMoves: ["h1h3", "d3c2", "h3a3"],
      rating: 1240,
      motifs: ["rook_endgame", "skewer"],
      explanation: "Rh3+! Skewers Black's king on d3 and rook on a3, winning the rook cleanly.",
      goal: "win",
    },
    {
      id: "p5-8",
      levelId: 5,
      title: "Queenside 3-on-3 Pawn Breakthrough",
      fen: "8/ppp5/8/PPP5/8/8/8/4K1k1 w - - 0 1",
      solutionMoves: ["b5b6"],
      rating: 1260,
      motifs: ["pawn_breakthrough", "pawn_endgame"],
      explanation: "b6! Sacrifices a pawn to break through and create an unstoppable passed pawn.",
      goal: "win",
    },
    {
      id: "p5-9",
      levelId: 5,
      title: "Equal Rook Endgame Back-Rank Mate",
      fen: "6k1/5ppp/8/8/8/8/1r3PPP/4R1K1 w - - 0 1",
      solutionMoves: ["e1e8"],
      rating: 1210,
      motifs: ["rook_endgame", "back_rank_mate", "mate_in_1"],
      explanation: "Re8# delivers back-rank mate before Black's active rook on the 2nd rank can create counterplay.",
      goal: "mate",
    },
    {
      id: "p5-10",
      levelId: 5,
      title: "Promote with Check",
      fen: "8/3P2k1/8/8/8/8/r7/4K3 w - - 0 1",
      solutionMoves: ["d7d8q"],
      rating: 1200,
      motifs: ["promotion"],
      explanation: "d8=Q promotes cleanly before Black's rook can stop the pawn.",
      goal: "win",
    },
  ],
};
