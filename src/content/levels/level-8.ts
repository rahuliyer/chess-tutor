import type { LevelDef } from "../types";

export const LEVEL_8: LevelDef = {
  id: 8,
  slug: "level-8-calculation-and-mastery",
  orderIndex: 8,
  title: "Calculation, Candidate Moves & Mastery",
  eloMin: 1525,
  eloMax: 1650,
  description:
    "Think like a strong club player: select candidate moves systematically, visualize 3–4 ply forcing variations without moving the pieces, and convert winning positions cleanly.",
  objectives: [
    "List 2–3 candidate moves before calculating instead of jumping from idea to idea",
    "Visualize 3-ply forcing lines (including opponent desperados and zwischenzugs)",
    "Convert material advantages with clean technique and find active defensive resources when worse",
  ],
  masteryCriteria: {
    minPuzzleAccuracy: 0.75,
    minPuzzlesAttempted: 8,
    requireSparringWin: true,
  },
  sparringConfig: {
    targetElo: 1600,
    coachFocus:
      "Structured candidate-move calculation, spotting zwischenzugs (in-between moves), and converting winning advantages cleanly.",
    thematicPositions: [
      {
        name: "Full Classical Game vs. 1600 Bot",
        fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
        playerColor: "w",
        focus: "Play a complete principled game and apply everything from Levels 1–8.",
      },
    ],
  },
  lessons: [
    {
      id: "l8-candidate-moves",
      levelId: 8,
      orderIndex: 1,
      slug: "kotovs-candidate-moves-method",
      title: "Kotov's Candidate Moves Method",
      summary:
        "Stop calculating randomly in circles: identify your top 2–3 candidate moves upfront and examine each branch once, cleanly.",
      estimatedMinutes: 6,
      steps: [
        {
          id: "l8-cm-1",
          type: "explain",
          title: "The Three-Step Calculation Routine",
          instruction:
            "In a critical position: (1) List ALL plausible candidate moves (always starting with checks, captures, and forcing threats). (2) Calculate each candidate move once to a clear resting position. (3) Compare the end positions and choose!",
          fen: "5r1k/6pp/7N/3Q4/8/8/8/6K1 w - - 0 1",
          orientation: "white",
          arrows: [
            { orig: "d5", dest: "g8", brush: "green" },
            { orig: "h6", dest: "f7", brush: "blue" },
          ],
          explanation:
            "Notice how checking the forcing queen sacrifice Qg8+! first immediately reveals mate in 2 (1. Qg8+ Rxg8 2. Nf7#), whereas playing Nf7+ first lets Black escape via Kg8.",
        },
        {
          id: "l8-cm-2",
          type: "find_best",
          title: "Choose the Right Move Order",
          instruction:
            "You have two tempting forcing candidates: Nf7+ and Qg8+. Calculate both to the end — only ONE forces checkmate in 2!",
          fen: "5r1k/6pp/7N/3Q4/8/8/8/6K1 w - - 0 1",
          orientation: "white",
          expectedMoves: ["d5g8"],
          wrongMoveHint:
            "If you play 1. Nf7+ first, Black plays 1... Kg8 and avoids mate! Try 1. Qg8+!! instead to trap the king.",
          successMessage:
            "Brilliant! Move order is everything in calculation: 1. Qg8+ Rxg8 2. Nf7#!",
          explanation:
            "When two tactical ideas exist, always compare both move orders before touching a piece.",
        },
        {
          id: "l8-cm-3",
          type: "quiz",
          title: "Avoiding 'Candidate Hopping'",
          instruction:
            "Why does Grandmaster Alexander Kotov warn against jumping back and forth between the same two moves five times?",
          fen: "5r1k/6pp/7N/6Q1/8/8/8/6K1 w - - 0 1",
          orientation: "white",
          quizOptions: [
            "It wastes clock time and clouds your visualization; analyzing each candidate once to a clear conclusion is faster and more accurate",
            "You are only allowed to consider one move per turn",
            "Tactics never require calculating more than one ply",
            "Checking moves should always be calculated last",
          ],
          correctOptionIndex: 0,
          explanation:
            "Clean, single-pass calculation preserves energy and dramatically reduces blunders under time pressure.",
        },
      ],
    },
    {
      id: "l8-forcing-lines",
      levelId: 8,
      orderIndex: 2,
      slug: "calculating-forcing-lines-and-zwischenzug",
      title: "Calculating 3-Ply Forcing Lines & Zwischenzug",
      summary:
        "Master the 'in-between move' (zwischenzug) — slipping in an unexpected check or threat before automatically recapturing.",
      estimatedMinutes: 6,
      steps: [
        {
          id: "l8-fl-1",
          type: "explain",
          title: "Never Recapture on Autopilot!",
          instruction:
            "A zwischenzug ('in-between move') interrupts an expected trade sequence with a stronger forcing move — usually a check, mating threat, or attack on the enemy queen.",
          fen: "r4rk1/ppp2ppp/8/8/8/8/PPP2PPP/R3R1K1 w - - 0 1",
          orientation: "white",
          arrows: [{ orig: "e1", dest: "e8", brush: "green" }],
          explanation:
            "Before recapturing a piece automatically, pause for 3 seconds and ask: 'Do I have a check or stronger threat FIRST?'",
        },
        {
          id: "l8-fl-2",
          type: "find_best",
          title: "Look Beyond the First Capture",
          instruction:
            "Use the Draw Arrows tool on mobile/iPad to visualize! White has a forcing sequence that wins on the back rank.",
          fen: "3r2k1/5ppp/8/8/8/8/5PPP/3RR1K1 w - - 0 1",
          orientation: "white",
          expectedMoves: ["d1d8"],
          wrongMoveHint:
            "Rxd8# is already checkmate — always check forcing moves first!",
          successMessage:
            "Clean checkmate! Doubled rooks on an open file create lethal forcing lines.",
          explanation:
            "Always verify whether the very first forcing check already ends the game.",
        },
        {
          id: "l8-fl-3",
          type: "quiz",
          title: "What Is a Zwischenzug?",
          instruction:
            "Which best describes a zwischenzug (in-between move)?",
          fen: "3r2k1/5ppp/8/8/8/8/5PPP/3RR1K1 w - - 0 1",
          orientation: "white",
          quizOptions: [
            "Inserting an unexpected forcing check or threat before making an expected recapture",
            "Repeating moves three times for a draw",
            "Castling queenside instead of kingside",
            "Trading queens in the opening",
          ],
          correctOptionIndex: 0,
          explanation:
            "Spotting zwischenzugs — both for yourself and for your opponent — is a hallmark of 1600+ chess.",
        },
      ],
    },
    {
      id: "l8-converting-and-defending",
      levelId: 8,
      orderIndex: 3,
      slug: "converting-advantages-and-active-defense",
      title: "Converting Advantages & Active Defense",
      summary:
        "Trade pieces (not pawns) when ahead, keep your pieces active when behind, and never relax before checkmate.",
      estimatedMinutes: 6,
      steps: [
        {
          id: "l8-cd-1",
          type: "explain",
          title: "Trade Pieces When Up, Trade Pawns When Down",
          instruction:
            "When you are up a clean piece, simplify by trading off your opponent's active pieces (especially queens and rooks!) while keeping pawns on the board to promote.",
          fen: "6k1/5ppp/8/8/8/5N2/5PPP/6K1 w - - 0 1",
          orientation: "white",
          explanation:
            "Conversely, when you are down material, keep your pieces active for counterplay and try to trade off as many PAWNS as possible — without pawns, your opponent may not have enough material to win!",
        },
        {
          id: "l8-cd-2",
          type: "quiz",
          title: "Converting a Clean Extra Piece",
          instruction:
            "You are up a full Rook in the middlegame, and your opponent offers a Queen trade. Assuming no tactical trap, should you accept?",
          fen: "6k1/5ppp/8/8/8/5N2/5PPP/6K1 w - - 0 1",
          orientation: "white",
          quizOptions: [
            "Yes! Trading queens removes your opponent's best chance of perpetual check or counterattack, making the extra rook trivial to convert",
            "No, never trade queens when ahead",
            "Only if you can also give back your extra rook",
            "Avoid all trades and launch a speculative sacrifice",
          ],
          correctOptionIndex: 0,
          explanation:
            "Simplifying into a zero-counterplay endgame is the mark of disciplined 1600+ technique.",
        },
        {
          id: "l8-cd-3",
          type: "quiz",
          title: "The #1 Rule of Defending a Worse Position",
          instruction:
            "You blundered a pawn and stand slightly worse in a rook endgame. What gives you the best practical chance to save the game?",
          fen: "6k1/5ppp/8/8/8/5N2/5PPP/6K1 w - - 0 1",
          orientation: "white",
          quizOptions: [
            "Keep your rook and king as active as possible, create counter-threats, and trade pawns toward a theoretical draw (like Philidor)",
            "Glue your rook passively to your back rank and hope your opponent blunders",
            "Resign immediately whenever down one pawn",
            "Trade rooks into a losing King + Pawn endgame",
          ],
          correctOptionIndex: 0,
          explanation:
            "Active defense saves countless games — passive defense almost always loses slowly.",
        },
      ],
    },
  ],
  puzzles: [
    {
      id: "p8-1",
      levelId: 8,
      title: "Calculation: Mate in 2 Queen Sac",
      fen: "5r1k/6pp/7N/3Q4/8/8/8/6K1 w - - 0 1",
      solutionMoves: ["d5g8", "f8g8", "h6f7"],
      rating: 1540,
      motifs: ["calculation", "smothered_mate", "mate_in_2"],
      explanation: "1. Qg8+!! Rxg8 2. Nf7# — accurate move order forces mate in 2.",
      goal: "mate",
    },
    {
      id: "p8-2",
      levelId: 8,
      title: "Doubled Rooks Mate in 2",
      fen: "2r3k1/5ppp/8/8/8/8/5PPP/2R1R1K1 w - - 0 1",
      solutionMoves: ["c1c8"],
      rating: 1530,
      motifs: ["calculation", "back_rank_mate"],
      explanation: "Rxc8# finishes immediately!",
      goal: "mate",
    },
    {
      id: "p8-3",
      levelId: 8,
      title: "Rook Sacrifice Clears the Diagonal (Mate in 2)",
      fen: "5rk1/1bq2ppp/8/7Q/8/6R1/1B3PPP/6K1 w - - 0 1",
      solutionMoves: ["g3g7", "g8h8", "h5h7"],
      rating: 1580,
      motifs: ["calculation", "sacrifice", "mate_in_2"],
      explanation: "1. Rxg7+!! Kh8 2. Qxh7# — the b2 bishop defends g7, turning the rook sacrifice into forced mate in 2!",
      goal: "mate",
    },
    {
      id: "p8-4",
      levelId: 8,
      title: "Back-Rank Overload Wins the Queen",
      fen: "3r2k1/pp3ppp/8/3q4/8/3Q3P/PP3PP1/4R1K1 w - - 0 1",
      solutionMoves: ["d3d5"],
      rating: 1560,
      motifs: ["overloading", "back_rank_mate"],
      explanation: "Qxd5! Black cannot recapture Rxd5 because 2. Re8# is instant checkmate!",
      goal: "win",
    },
    {
      id: "p8-5",
      levelId: 8,
      title: "Double Check Fork Wins the Queen",
      fen: "r1b1k2r/pppq1ppp/8/8/4N3/8/PPP2PPP/R2QR1K1 w kq - 0 1",
      solutionMoves: ["e4f6"],
      rating: 1570,
      motifs: ["calculation", "double_check", "fork"],
      explanation: "Nf6+! Unleashes double check from the knight and e1 rook while forking Black's queen on d7!",
      goal: "win",
    },
    {
      id: "p8-6",
      levelId: 8,
      title: "Endgame Conversion via Breakthrough",
      fen: "8/5ppp/8/5PPP/8/8/8/1k4K1 w - - 0 1",
      solutionMoves: ["g5g6"],
      rating: 1590,
      motifs: ["endgame", "pawn_breakthrough"],
      explanation: "g6! The 3-on-3 pawn breakthrough guarantees an unstoppable passed pawn.",
      goal: "win",
    },
    {
      id: "p8-7",
      levelId: 8,
      title: "Back-Rank Queen Deflection Combination",
      fen: "4r1k1/5ppp/8/8/4q3/4Q2P/5PP1/3R2K1 w - - 0 1",
      solutionMoves: ["e3e4"],
      rating: 1600,
      motifs: ["calculation", "back_rank_mate", "deflection"],
      explanation: "1. Qxe4! Exploits Black's weak back rank — 1... Rxe4?? allows 2. Rd8+ Re8 3. Rxe8#!",
      goal: "win",
    },
    {
      id: "p8-8",
      levelId: 8,
      title: "Queen Sacrifice Clears the h-File (Mate in 2)",
      fen: "6rk/2q2pp1/2n2P1p/8/7Q/7R/5PPP/6K1 w - - 0 1",
      solutionMoves: ["h4h6", "g7h6", "h3h6"],
      rating: 1610,
      motifs: ["calculation", "sacrifice", "mate_in_2"],
      explanation: "1. Qxh6+!! gxh6 2. Rxh6# — White's f6 pawn covers g7 while Black's own g8 rook blocks the escape!",
      goal: "mate",
    },
    {
      id: "p8-9",
      levelId: 8,
      title: "Tactical Deflection on the Back Rank",
      fen: "2r3k1/2q2ppp/8/8/8/8/2Q2PPP/3R2K1 w - - 0 1",
      solutionMoves: ["c2c7"],
      rating: 1620,
      motifs: ["deflection", "calculation"],
      explanation: "1. Qxc7! Black cannot recapture 1... Rxc7 because 2. Rd8+ Rc8 3. Rxc8# is checkmate!",
      goal: "win",
    },
    {
      id: "p8-10",
      levelId: 8,
      title: "Deep Back-Rank Clearance Combination",
      fen: "2r1r1k1/5ppp/8/8/8/1q5P/3Q1PP1/2RR2K1 w - - 0 1",
      solutionMoves: ["c1c8"],
      rating: 1640,
      motifs: ["calculation", "back_rank_mate", "overloading"],
      explanation: "1. Rxc8! After 1... Rxc8 2. Qd8+! Rxd8 3. Rxd8#, Black's back rank collapses completely!",
      goal: "win",
    },
  ],
};
