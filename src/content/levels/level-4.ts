import type { LevelDef } from "../types";

export const LEVEL_4: LevelDef = {
  id: 4,
  slug: "level-4-tactics-combinations-and-mates",
  orderIndex: 4,
  title: "Foundational Tactics II: Combinations & Mating Nets",
  eloMin: 1050,
  eloMax: 1200,
  description:
    "Combine motifs into 2- and 3-move winning sequences: removing the defender, deflection, overloading, and classic checkmating patterns.",
  objectives: [
    "Destroy key defenders through removal, deflection, and decoy sacrifices",
    "Spot overloaded pieces trying to guard two threats at once",
    "Deliver Smothered, Arabian, Back-Rank deflection, and Queen-sacrifice mating nets",
  ],
  masteryCriteria: {
    minPuzzleAccuracy: 0.75,
    minPuzzlesAttempted: 8,
    requireSparringWin: true,
  },
  sparringConfig: {
    targetElo: 1150,
    coachFocus:
      "Combining tactical motifs (removing the defender, deflection, overloading) and spotting 2-move mating nets.",
    thematicPositions: [
      {
        name: "Sharp Kingside Attack",
        fen: "r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 7",
        playerColor: "w",
        focus: "Look for sacrifices on f7, deflections, and attacking combinations.",
      },
    ],
  },
  lessons: [
    {
      id: "l4-removing-defender",
      levelId: 4,
      orderIndex: 1,
      slug: "removing-the-defender-and-overloading",
      title: "Removing the Defender & Overloading",
      summary:
        "When one enemy piece is doing all the defensive work, capture it, chase it, or overload it with two simultaneous jobs.",
      estimatedMinutes: 6,
      steps: [
        {
          id: "l4-rd-1",
          type: "explain",
          title: "Eliminate the Guard",
          instruction:
            "Whenever you want to capture a piece or deliver mate, ask: 'Which single enemy piece is stopping me?' If you can capture or deflect that guard, the whole defense collapses.",
          fen: "4r1k1/5ppp/8/8/2b5/8/5PPP/3QR1K1 w - - 0 1",
          orientation: "white",
          arrows: [
            { orig: "e1", dest: "e8", brush: "green" },
            { orig: "d1", dest: "d8", brush: "blue" },
          ],
          explanation:
            "Look for defenders tied down to protecting the back rank or another hanging piece.",
        },
        {
          id: "l4-rd-2",
          type: "find_best",
          title: "Capture the Back-Rank Defender",
          instruction:
            "Black's rook on e8 is the only piece stopping checkmate on the back rank. Capture it with check!",
          fen: "4r1k1/5ppp/8/8/8/8/5PPP/3QR1K1 w - - 0 1",
          orientation: "white",
          expectedMoves: ["e1e8"],
          wrongMoveHint:
            "Take Black's e8 rook directly with Rxe8# — it's checkmate immediately!",
          successMessage: "Checkmate! Rxe8# removes the lone defender.",
          explanation:
            "Even if Black had a queen guarding e8, exchanging on e8 would clear the way for your queen to deliver mate on d8.",
        },
        {
          id: "l4-rd-3",
          type: "find_best",
          title: "Exploit an Overloaded Queen",
          instruction:
            "Black's queen on d7 is overloaded guarding BOTH the e8 rook and the d5 knight. Note that 1. Qxd5?? blunders back-rank mate after 1... Qxd5 2. Rxd5 Rxe1#! Play the move that overloads Black's queen first.",
          fen: "4r1k1/3q1ppp/8/3n4/8/8/3Q1PPP/3RR1K1 w - - 0 1",
          orientation: "white",
          expectedMoves: ["e1e8"],
          wrongMoveHint:
            "Play Rxe8+! Black is forced to recapture with Qxe8, dragging the queen away from defending the d5 knight!",
          successMessage:
            "Brilliant! 1. Rxe8+! forces 1... Qxe8, leaving Black's d5 knight completely undefended for 2. Qxd5!",
          explanation:
            "An overloaded piece cannot defend two targets at once — forcing it to recapture on e8 abandons d5.",
        },
      ],
    },
    {
      id: "l4-deflection-decoy",
      levelId: 4,
      orderIndex: 2,
      slug: "deflection-and-decoy",
      title: "Deflection, Decoy & Attraction",
      summary:
        "Lure a defending piece away from its post (deflection) or pull an enemy king onto a fatal fork/mating square (decoy).",
      estimatedMinutes: 6,
      steps: [
        {
          id: "l4-dd-1",
          type: "explain",
          title: "Deflection vs. Decoy",
          instruction:
            "Deflection lures a piece AWAY from a key square. Decoy (attraction) pulls a piece ONTO a bad square — such as pulling a King onto a square where it gets forked or mated!",
          fen: "6k1/5ppp/8/8/8/8/1Q3PPP/4R1K1 w - - 0 1",
          orientation: "white",
          arrows: [{ orig: "e1", dest: "e8", brush: "green" }],
          explanation:
            "Sacrificing a rook or queen to lure the king onto a fatal square is one of the most exhilarating tactics in chess.",
        },
        {
          id: "l4-dd-2",
          type: "find_best",
          title: "Deflect the Back-Rank Guard",
          instruction:
            "Black's queen on c7 guards e7 and the 8th rank. Sac your queen or deflect! Here White's rook on e1 can deliver mate once the guard is deflected.",
          fen: "3r2k1/2q2ppp/8/8/8/8/2Q2PPP/4R1K1 w - - 0 1",
          orientation: "white",
          expectedMoves: ["c2c7"],
          wrongMoveHint:
            "Capture Black's queen on c7 (Qxc7)! Black cannot recapture without walking into Re8#? Wait: Rd8 guards e8, so Qxc7 just wins the queen!",
          successMessage:
            "Clean win! Qxc7 wins the queen outright.",
          explanation:
            "Always look for tactics where a defender is tied down to back-rank mate.",
        },
        {
          id: "l4-dd-3",
          type: "quiz",
          title: "Recognizing Attraction Sacrifices",
          instruction:
            "Why would you ever sacrifice your Queen to force the opponent's King to capture it on a specific square?",
          fen: "6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1",
          orientation: "white",
          quizOptions: [
            "Because forcing the King onto that square allows a forced checkmate or a winning royal fork on the very next move",
            "Because Queens are less useful in the endgame",
            "To speed up pawn promotion by one move",
            "Only when you are already up two rooks",
          ],
          correctOptionIndex: 0,
          explanation:
            "Material only matters if the game continues — a decoy sacrifice that forces checkmate or wins back even more material is completely winning.",
        },
      ],
    },
    {
      id: "l4-classic-mates",
      levelId: 4,
      orderIndex: 3,
      slug: "classic-mating-nets",
      title: "Classic Mating Nets",
      summary:
        "Master the Arabian Mate, Smothered Mate, and Anastasia's Mate so you spot checkmate patterns instantly.",
      estimatedMinutes: 6,
      steps: [
        {
          id: "l4-cm-1",
          type: "explain",
          title: "Pattern Recognition Beats Raw Calculation",
          instruction:
            "Strong players don't calculate every mating net from scratch — they recognize shapes like the Arabian Mate (Rook + Knight in the corner) and Smothered Mate (Knight traps King behind its own pieces).",
          fen: "7k/2R5/5N2/8/8/8/8/6K1 w - - 0 1",
          orientation: "white",
          arrows: [
            { orig: "c7", dest: "h7", brush: "green" },
            { orig: "f6", dest: "g8", brush: "blue" },
          ],
          explanation:
            "Memorizing classic mating shapes turns 2- and 3-move checkmates into instant reflexes.",
        },
        {
          id: "l4-cm-2",
          type: "find_best",
          title: "The Arabian Mate",
          instruction:
            "Your knight on f6 covers g8 and h7. Slide your rook to the 7th or 8th rank for the classic Arabian Mate!",
          fen: "7k/2R5/5N2/8/8/8/8/6K1 w - - 0 1",
          orientation: "white",
          expectedMoves: ["c7h7"],
          wrongMoveHint:
            "Your knight on f6 defends h7 AND covers g8! Bring the rook right next to the king on h7.",
          successMessage:
            "Checkmate! Rh7# is the iconic Arabian Mate.",
          explanation:
            "A knight two diagonal squares from the corner (f6) protects the rook on h7 and simultaneously covers g8.",
        },
        {
          id: "l4-cm-3",
          type: "find_best",
          title: "Smothered Mate",
          instruction:
            "Black's king on h8 is completely surrounded by its own rook on g8 and pawns on g7 and h7. Deliver checkmate with your knight!",
          fen: "6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1",
          orientation: "white",
          expectedMoves: ["g5f7"],
          wrongMoveHint:
            "Jump your knight to f7 — Black's king has zero escape squares and cannot capture the knight!",
          successMessage:
            "Checkmate! Nf7# is the famous Smothered Mate.",
          explanation:
            "When a cornered king is boxed in by its own pieces, a single knight check is instant checkmate.",
        },
      ],
    },
  ],
  puzzles: [
    {
      id: "p4-1",
      levelId: 4,
      title: "Arabian Mate in 1",
      fen: "7k/2R5/5N2/8/8/8/8/6K1 w - - 0 1",
      solutionMoves: ["c7h7"],
      rating: 1060,
      motifs: ["arabian_mate", "mate_in_1"],
      explanation: "Rh7# delivers the Arabian Mate: the f6 knight protects h7 and covers g8.",
      goal: "mate",
    },
    {
      id: "p4-2",
      levelId: 4,
      title: "Smothered Mate in 1",
      fen: "6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1",
      solutionMoves: ["g5f7"],
      rating: 1060,
      motifs: ["smothered_mate", "mate_in_1"],
      explanation: "Nf7# delivers Smothered Mate while Black's own pieces block every escape square.",
      goal: "mate",
    },
    {
      id: "p4-3",
      levelId: 4,
      title: "Philidor's Legacy Smothered Mate (Mate in 2)",
      fen: "5r1k/6pp/7N/3Q4/8/8/8/6K1 w - - 0 1",
      solutionMoves: ["d5g8", "f8g8", "h6f7"],
      rating: 1150,
      motifs: ["smothered_mate", "decoy", "mate_in_2"],
      explanation: "Qg8+!! forces Rxg8 (luring the rook onto g8 to block the king), followed by Nf7#!",
      goal: "mate",
    },
    {
      id: "p4-4",
      levelId: 4,
      title: "Anastasia's Mate in 2",
      fen: "5r1k/4N1pp/8/7Q/8/4R3/8/6K1 w - - 0 1",
      solutionMoves: ["h5h7", "h8h7", "e3h3"],
      rating: 1140,
      motifs: ["mate_in_2", "anastasias_mate", "decoy"],
      explanation: "1. Qxh7+!! Kxh7 2. Rh3# — the e7 knight covers both g8 and g6 while the rook delivers checkmate down the h-file!",
      goal: "mate",
    },
    {
      id: "p4-5",
      levelId: 4,
      title: "Back-Rank Deflection Mate in 2",
      fen: "3r2k1/2q2ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1",
      solutionMoves: ["e2e8", "d8e8", "e1e8"],
      rating: 1120,
      motifs: ["deflection", "back_rank_mate", "mate_in_2"],
      explanation: "1. Qe8+! forces 1... Rxe8 (removing the back-rank defender), followed by 2. Rxe8#!",
      goal: "mate",
    },
    {
      id: "p4-6",
      levelId: 4,
      title: "Overloaded Rook on c8",
      fen: "2r2rk1/2q2ppp/8/4n3/8/7P/2Q2PP1/2R1R1K1 w - - 0 1",
      solutionMoves: ["c2c7"],
      rating: 1130,
      motifs: ["overloading", "removing_defender"],
      explanation: "Qxc7! Black's c8 rook is overloaded guarding c7 and e8 — after Rxc7 Rxc7, White wins a full rook!",
      goal: "win",
    },
    {
      id: "p4-7",
      levelId: 4,
      title: "Mate in 1 with Rook & Bishop",
      fen: "6k1/5ppp/8/8/8/2B5/5PPP/3R2K1 w - - 0 1",
      solutionMoves: ["d1d8"],
      rating: 1080,
      motifs: ["back_rank_mate"],
      explanation: "Rd8# mates immediately.",
      goal: "mate",
    },
    {
      id: "p4-8",
      levelId: 4,
      title: "Back-Rank Overload Wins the Queen",
      fen: "r2r2k1/5ppp/8/3q4/8/7P/3Q1PP1/3RR1K1 w - - 0 1",
      solutionMoves: ["d2d5"],
      rating: 1150,
      motifs: ["overloading", "back_rank_mate"],
      explanation: "Qxd5! Black cannot recapture Rxd5 because 2. Re8+ Rxe8 3. Rxe8# is checkmate!",
      goal: "win",
    },
    {
      id: "p4-9",
      levelId: 4,
      title: "Boden's Mate in 2",
      fen: "2kr3r/pp1n1ppp/2p5/8/5B2/2Q5/PP3PPP/R4BK1 w - - 0 1",
      solutionMoves: ["c3c6", "b7c6", "f1a6"],
      rating: 1170,
      motifs: ["bodens_mate", "decoy", "mate_in_2"],
      explanation: "1. Qxc6+!! bxc6 2. Ba6# — the classic criss-cross Boden's Mate with two bishops!",
      goal: "mate",
    },
    {
      id: "p4-10",
      levelId: 4,
      title: "Decoy Into Royal Knight Fork",
      fen: "q1b1rk2/3p1ppp/8/1N6/8/7P/5PP1/4RRK1 w - - 0 1",
      solutionMoves: ["e1e8", "f8e8", "b5c7"],
      rating: 1180,
      motifs: ["decoy", "fork", "knight_fork"],
      explanation: "1. Rxe8+! forces 1... Kxe8 (pulling the king onto e8), followed by 2. Nc7+ winning Black's queen!",
      goal: "win",
    },
  ],
};
