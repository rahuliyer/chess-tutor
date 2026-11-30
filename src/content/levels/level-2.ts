import type { LevelDef } from "../types";

export const LEVEL_2: LevelDef = {
  id: 2,
  slug: "level-2-opening-principles",
  orderIndex: 2,
  title: "Opening Principles & King Safety",
  eloMin: 750,
  eloMax: 900,
  description:
    "Play confident openings without memorizing 20 moves of theory by mastering center control, rapid development, early castling, and defending early queen traps.",
  objectives: [
    "Claim and contest the central squares (e4, d4, e5, d5) with pawns and minor pieces",
    "Develop knights and bishops quickly, avoid moving the same piece twice, and connect rooks",
    "Refute Scholar's Mate and early queen raids calmly while gaining a lead in development",
  ],
  masteryCriteria: {
    minPuzzleAccuracy: 0.75,
    minPuzzlesAttempted: 8,
    requireSparringWin: true,
  },
  sparringConfig: {
    targetElo: 850,
    coachFocus:
      "Controlling the center, developing minor pieces rapidly, castling before move 10, and not bringing the queen out too early.",
    thematicPositions: [
      {
        name: "Classical 1. e4 e5",
        fen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
        playerColor: "w",
        focus: "Develop knights and bishops toward the center and castle early.",
      },
      {
        name: "Defend the Early Queen Raid",
        fen: "rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2",
        playerColor: "b",
        focus: "Defend e5 with a developing move and punish White's early queen.",
      },
    ],
  },
  lessons: [
    {
      id: "l2-center-control",
      levelId: 2,
      orderIndex: 1,
      slug: "controlling-the-center",
      title: "Controlling the Center",
      summary:
        "Why the four center squares (e4, d4, e5, d5) are the highway of the chessboard and how to fight for them from move 1.",
      estimatedMinutes: 5,
      steps: [
        {
          id: "l2-cc-1",
          type: "explain",
          title: "The Golden Center Squares",
          instruction:
            "Pieces placed in or pointing at e4, d4, e5, and d5 control twice as many squares and can pivot to either flank in one move.",
          fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
          orientation: "white",
          arrows: [
            { orig: "e2", dest: "e4", brush: "green" },
            { orig: "d2", dest: "d4", brush: "blue" },
          ],
          explanation:
            "Opening with 1. e4 or 1. d4 immediately stakes a claim in the center and opens diagonals for your bishop and queen.",
        },
        {
          id: "l2-cc-2",
          type: "play_move",
          title: "Claim the Center & Attack e5",
          instruction:
            "After 1. e4 e5, develop your kingside knight to attack Black's e5 pawn and fight for the center!",
          fen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
          orientation: "white",
          arrows: [{ orig: "g1", dest: "f3", brush: "green" }],
          expectedMoves: ["g1f3"],
          wrongMoveHint:
            "Develop your g1 knight toward the center (g1 to f3) so it attacks e5 and clears the way to castle.",
          successMessage:
            "Textbook! Nf3 develops a piece, attacks Black's center pawn, and clears f1/g1 for castling.",
          explanation:
            "Developing with a threat forces your opponent to respond rather than execute their own plan.",
        },
        {
          id: "l2-cc-3",
          type: "play_move",
          title: "Build a Full Pawn Center",
          instruction:
            "Black played a passive move (1... a6) ignoring the center. Take the entire center by pushing your d-pawn two squares!",
          fen: "rnbqkbnr/1ppppppp/p7/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
          orientation: "white",
          arrows: [{ orig: "d2", dest: "d4", brush: "green" }],
          expectedMoves: ["d2d4"],
          wrongMoveHint:
            "When your opponent lets you occupy both e4 and d4 with pawns, take them both with d2-d4!",
          successMessage:
            "Awesome! Your pawns on e4 and d4 dominate the board and open lines for both bishops.",
          explanation:
            "A duo of pawns on e4 and d4 restricts the opponent's minor pieces and gives you a huge space advantage.",
        },
      ],
    },
    {
      id: "l2-rapid-development",
      levelId: 2,
      orderIndex: 2,
      slug: "rapid-development-and-rooks",
      title: "Rapid Development & Connecting Rooks",
      summary:
        "Bring every minor piece into the game once, castle early, and connect your rooks on the first rank.",
      estimatedMinutes: 5,
      steps: [
        {
          id: "l2-rd-1",
          type: "explain",
          title: "Knights Before Bishops, Castle Early",
          instruction:
            "Knights have one best starting square (f3/c3 or f6/c6), while bishops can wait a move to pick their sharpest diagonal.",
          fen: "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3",
          orientation: "white",
          arrows: [
            { orig: "f1", dest: "c4", brush: "green" },
            { orig: "f1", dest: "b5", brush: "blue" },
          ],
          explanation:
            "Once your kingside knight and bishop step out, you are ready to castle kingside by move 4 or 5!",
        },
        {
          id: "l2-rd-2",
          type: "play_move",
          title: "Develop the Bishop & Eye f7",
          instruction:
            "Bring your light-squared bishop out to c4 (the Italian Game), targeting Black's weakest starting square f7 and preparing to castle.",
          fen: "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3",
          orientation: "white",
          arrows: [{ orig: "f1", dest: "c4", brush: "green" }],
          expectedMoves: ["f1c4"],
          wrongMoveHint:
            "Move the f1 bishop diagonally to c4 to aim at f7 and clear the kingside for castling.",
          successMessage:
            "Great! Your kingside is clear and you can castle on the very next move.",
          explanation:
            "Bc4 controls the d5 central square and puts immediate pressure on f7.",
        },
        {
          id: "l2-rd-3",
          type: "quiz",
          title: "Connecting Your Rooks",
          instruction:
            "What does it mean to 'complete your development' in the opening?",
          fen: "r1bq1rk1/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 6",
          orientation: "white",
          quizOptions: [
            "All minor pieces are developed, the king is castled, and the queen steps up so both rooks see each other",
            "Pushing all 8 pawns at least one square",
            "Trading off both knights before move 10",
            "Moving the queen to the enemy's half of the board on move 3",
          ],
          correctOptionIndex: 0,
          explanation:
            "When your rooks are connected on the back rank, they protect each other and are ready to seize open central files!",
        },
      ],
    },
    {
      id: "l2-refuting-queen-traps",
      levelId: 2,
      orderIndex: 3,
      slug: "refuting-early-queen-attacks",
      title: "Refuting Early Queen Attacks",
      summary:
        "Calmly neutralize Scholar's Mate (2. Qh5) while developing pieces with tempo against the exposed enemy queen.",
      estimatedMinutes: 5,
      steps: [
        {
          id: "l2-eq-1",
          type: "explain",
          title: "Don't Panic Against 2. Qh5!",
          instruction:
            "White threatens Qxe5+ (winning your pawn with check). Many beginners panic and play 2... g6?? — which blunders the rook on h8 after 3. Qxe5+!",
          fen: "rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2",
          orientation: "black",
          arrows: [
            { orig: "h5", dest: "e5", brush: "red" },
            { orig: "b8", dest: "c6", brush: "green" },
          ],
          explanation:
            "First protect the e5 pawn with a natural developing move (2... Nc6). ONLY chase the queen with g6 once e5 is safely defended!",
        },
        {
          id: "l2-eq-2",
          type: "play_move",
          title: "Step 1: Defend e5 with Development",
          instruction:
            "Defend your e5 pawn cleanly by developing your queenside knight to c6.",
          fen: "rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2",
          orientation: "black",
          expectedMoves: ["b8c6"],
          wrongMoveHint:
            "Develop your b8 knight to c6 to defend the e5 pawn without weakening your kingside.",
          successMessage:
            "Perfect! e5 is rock-solid, and your knight is developed.",
          explanation:
            "2... Nc6 defends e5 cleanly and sets up ...g6 next if White tries 3. Bc4.",
        },
        {
          id: "l2-eq-3",
          type: "play_move",
          title: "Step 2: Block Scholar's Mate & Chase the Queen",
          instruction:
            "White played 3. Bc4 threatening Qxf7#. Now that e5 is defended, push g6 to block the mate threat and kick White's queen!",
          fen: "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3",
          orientation: "black",
          arrows: [
            { orig: "h5", dest: "f7", brush: "red" },
            { orig: "g7", dest: "g6", brush: "green" },
          ],
          expectedMoves: ["g7g6"],
          wrongMoveHint:
            "Push your g7 pawn one square to g6 — it blocks the queen's attack on f7 AND attacks the queen!",
          successMessage:
            "Awesome! After 4. Qf3 Nf6, Black has stopped mate completely and leads in development.",
          explanation:
            "When an opponent brings their queen out too early, defend calmly and gain free developing moves by kicking it around.",
        },
      ],
    },
  ],
  puzzles: [
    {
      id: "p2-1",
      levelId: 2,
      title: "Punish 2... g6?? Blunder",
      fen: "rnbqkbnr/pppp1p1p/6p1/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR w KQkq - 0 3",
      solutionMoves: ["h5e5", "d8e7", "e5h8"],
      rating: 780,
      motifs: ["opening_trap", "fork"],
      explanation: "Qxe5+ forks Black's king and the h8 rook — the exact reason Black must play 2... Nc6 before ...g6!",
      goal: "win",
    },
    {
      id: "p2-2",
      levelId: 2,
      title: "Smothered Mate in the Opening",
      fen: "r1bqkb1r/pppp1ppp/2n5/4n3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 4",
      solutionMoves: ["f3e5"],
      rating: 760,
      motifs: ["hanging_piece", "opening_principles"],
      explanation: "Black jumped the knight prematurely; Nxe5 wins a free piece if undefended — let Stockfish audit!",
      goal: "win",
    },
    {
      id: "p2-3",
      levelId: 2,
      title: "Punish the Wayward Queen",
      fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/5N2/PPPP1PPP/RNB1K2R b KQkq - 5 4",
      solutionMoves: ["f6h5"],
      rating: 780,
      motifs: ["early_queen", "hanging_piece"],
      explanation: "Nxh5 captures White's exposed queen cleanly — a classic punishment for careless early queen raids.",
      goal: "win",
    },
    {
      id: "p2-4",
      levelId: 2,
      title: "Win the Trapped Queen on h4",
      fen: "rnb1kbnr/pppp1ppp/8/4p3/4P2q/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3",
      solutionMoves: ["f3h4"],
      rating: 760,
      motifs: ["hanging_piece", "early_queen"],
      explanation: "Nxh4 captures the prematurely developed Black queen for free.",
      goal: "win",
    },
    {
      id: "p2-5",
      levelId: 2,
      title: "Fried Liver Follow-Up: Qf3+ Double Attack",
      fen: "r1bq1b1r/ppp2kpp/8/3np3/2B5/8/PPPP1PPP/RNBQK2R w KQ - 0 7",
      solutionMoves: ["d1f3"],
      rating: 840,
      motifs: ["fork", "opening_tactics"],
      explanation: "Qf3+! After the Fried Liver sacrifice Nxf7 Kxf7, Qf3+ checks Black's exposed king while pinning and attacking the d5 knight!",
      goal: "win",
    },
    {
      id: "p2-6",
      levelId: 2,
      title: "Petrov's Trap Discovered Check",
      fen: "rnbqkb1r/pppp1ppp/5n2/4N3/8/8/PPPPQPPP/RNB1KB1R w KQkq - 2 5",
      solutionMoves: ["e5c6"],
      rating: 820,
      motifs: ["discovered_check", "opening_trap"],
      explanation: "Nc6+! Unveils check from the e2 queen while attacking Black's queen on d8!",
      goal: "win",
    },
    {
      id: "p2-7",
      levelId: 2,
      title: "Fool's Mate Refutation",
      fen: "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2",
      solutionMoves: ["d8h4"],
      rating: 750,
      motifs: ["mate_in_1", "king_safety"],
      explanation: "Qh4# punishes White's fatal weakening of the e1-h4 diagonal (f3 and g4).",
      goal: "mate",
    },
    {
      id: "p2-8",
      levelId: 2,
      title: "Blackburne Shilling Smothered Mate",
      fen: "r1b1kbnr/pppp1Npp/8/8/3nq3/8/PPPPBP1P/RNBQKR2 b Qkq - 1 7",
      solutionMoves: ["d4f3"],
      rating: 860,
      motifs: ["smothered_mate", "mate_in_1", "opening_trap"],
      explanation: "Nf3#! The e2 bishop is pinned to the uncastled king by Black's e4 queen, making Nf3 instant checkmate!",
      goal: "mate",
    },
    {
      id: "p2-9",
      levelId: 2,
      title: "Center Fork Trick",
      fen: "r1bqk2r/ppp2ppp/3p4/2b1n3/4P3/2P5/PP1PBPPP/RNBQ1RK1 w kq - 0 6",
      solutionMoves: ["d2d4"],
      rating: 830,
      motifs: ["center_control", "fork"],
      explanation: "d4! The classic Center Fork Trick forks Black's bishop on c5 and knight on e5, winning a clean piece!",
      goal: "win",
    },
    {
      id: "p2-10",
      levelId: 2,
      title: "Punish Missed Castling on the e-File",
      fen: "r3k2r/ppp2ppp/2n1q3/8/8/8/PPP2PPP/R2QR1K1 w kq - 0 1",
      solutionMoves: ["e1e6"],
      rating: 850,
      motifs: ["pin", "king_safety"],
      explanation: "Rxe6+ wins Black's queen along the open e-file — punishing an uncastled king in the center!",
      goal: "win",
    },
  ],
};
