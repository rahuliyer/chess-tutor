import type { LevelDef } from "../types";

export const LEVEL_3: LevelDef = {
  id: 3,
  slug: "level-3-tactics-double-attacks",
  orderIndex: 3,
  title: "Foundational Tactics I: Double Attacks",
  eloMin: 900,
  eloMax: 1050,
  description:
    "Win material reliably by spotting forks, pins, skewers, and discovered attacks in open middlegames.",
  objectives: [
    "Spot knight, pawn, and queen forks targeting undefended pieces and kings",
    "Exploit absolute pins (against the king) and relative pins by piling up attackers",
    "Unleash skewers and discovered attacks/checks to win material by force",
  ],
  masteryCriteria: {
    minPuzzleAccuracy: 0.75,
    minPuzzlesAttempted: 8,
    requireSparringWin: true,
  },
  sparringConfig: {
    targetElo: 1000,
    coachFocus:
      "Spotting 2-move forks, pins, skewers, and discovered attacks in open middlegame positions.",
    thematicPositions: [
      {
        name: "Open Italian Middlegame",
        fen: "r1bq1rk1/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 6",
        playerColor: "w",
        focus: "Watch for bishop pins, knight forks on d5/f7, and open-file tactics.",
      },
      {
        name: "Scotch Open Center",
        fen: "r1bqkbnr/pppp1ppp/2n5/8/3NP3/8/PPP2PPP/RNBQKB1R b KQkq - 0 4",
        playerColor: "w",
        focus: "Exploit open central lines for double attacks and pins.",
      },
    ],
  },
  lessons: [
    {
      id: "l3-forks",
      levelId: 3,
      orderIndex: 1,
      slug: "knight-and-queen-forks",
      title: "Knight & Queen Forks",
      summary:
        "Attack two targets at once so your opponent can only rescue one — featuring the lethal Royal Knight Fork.",
      estimatedMinutes: 6,
      steps: [
        {
          id: "l3-fk-1",
          type: "explain",
          title: "What Makes a Fork Unstoppable?",
          instruction:
            "A fork attacks two valuable enemy pieces at the same time. Forks that give CHECK are extra deadly because the opponent MUST deal with the check first!",
          fen: "q3k3/8/8/1N6/8/8/7R/4K3 w - - 0 1",
          orientation: "white",
          arrows: [
            { orig: "b5", dest: "c7", brush: "green" },
            { orig: "c7", dest: "e8", brush: "red" },
            { orig: "c7", dest: "a8", brush: "red" },
          ],
          explanation:
            "Knights are the ultimate forking piece because they jump over blockers and cannot be attacked by the queen or rook they are forking.",
        },
        {
          id: "l3-fk-2",
          type: "find_best",
          title: "Execute the Royal Fork",
          instruction:
            "Fork Black's king on e8 and queen on a8 with a single knight jump!",
          fen: "q3k3/8/8/1N6/8/8/7R/4K3 w - - 0 1",
          orientation: "white",
          expectedMoves: ["b5c7"],
          wrongMoveHint:
            "Look for a knight square that attacks both e8 and a8 simultaneously (c7!).",
          successMessage:
            "Boom! Nc7+ forks king and queen, winning the queen next move.",
          explanation:
            "Whenever an enemy king and queen sit on the same color squares close together, scan immediately for a knight fork!",
        },
        {
          id: "l3-fk-3",
          type: "find_best",
          title: "The Pawn Fork",
          instruction:
            "Even a humble pawn can fork two pieces! Push your d3 pawn forward to attack both Black's c5 rook and e5 knight at the same time.",
          fen: "4k3/ppp2ppp/8/2r1n3/8/2PP4/PP3PPP/4K3 w - - 0 1",
          orientation: "white",
          expectedMoves: ["d3d4"],
          wrongMoveHint:
            "Push your d3 pawn one square to d4 — it is protected by c3 and forks Black's rook on c5 and knight on e5!",
          successMessage:
            "Textbook pawn fork! d4! attacks both Black's rook and knight at once, winning material cleanly.",
          explanation:
            "Pawns are worth only 1 point, so a protected pawn push that forks two enemy pieces almost always guarantees a clean gain of material.",
        },
      ],
    },
    {
      id: "l3-pins",
      levelId: 3,
      orderIndex: 2,
      slug: "absolute-and-relative-pins",
      title: "Absolute vs. Relative Pins",
      summary:
        "Immobilize enemy pieces along files, ranks, and diagonals — and learn the golden rule: 'PP on the PP' (Put Pressure on the Pinned Piece).",
      estimatedMinutes: 6,
      steps: [
        {
          id: "l3-pin-1",
          type: "explain",
          title: "Absolute vs. Relative Pins",
          instruction:
            "An ABSOLUTE pin pins a piece to the King (it is literally illegal to move). A RELATIVE pin pins a piece to a Queen or Rook (it can legally move, but doing so loses the more valuable piece behind it).",
          fen: "4k3/8/4r3/8/8/8/8/4R1K1 w - - 0 1",
          orientation: "white",
          arrows: [{ orig: "e1", dest: "e8", brush: "blue" }],
          explanation:
            "Once an enemy piece is pinned, don't rush to trade it off immediately — attack it again with a pawn or minor piece to win it cleanly!",
        },
        {
          id: "l3-pin-2",
          type: "find_best",
          title: "Pin the Queen to the King",
          instruction:
            "Black's king on g8 and queen on e6 sit on the same a2-g8 diagonal! Pin the queen to the king to win it by force.",
          fen: "6k1/6pp/4q3/8/8/8/2B2PPP/3Q2K1 w - - 0 1",
          orientation: "white",
          expectedMoves: ["c2b3"],
          wrongMoveHint:
            "Slide your light-squared bishop from c2 to b3 to pin Black's e6 queen directly to the g8 king!",
          successMessage:
            "Pinned! Black's queen cannot move off the diagonal and falls on the next move.",
          explanation:
            "Bishops, rooks, and queens are the three long-range pinning pieces.",
        },
        {
          id: "l3-pin-3",
          type: "find_best",
          title: "PP on the PP (Attack the Pinned Piece)",
          instruction:
            "Black's knight on c6 is absolutely pinned to the king on e8 by your b5 bishop. Attack the pinned knight with a pawn to win it!",
          fen: "r1b1k2r/1pp2ppp/2n5/pB2p3/3PP3/5N2/PPP2PPP/R3K2R w KQkq - 0 1",
          orientation: "white",
          expectedMoves: ["d4d5"],
          wrongMoveHint:
            "Push your d4 pawn to d5! The c6 knight is pinned to the king and cannot legally move.",
          successMessage:
            "Textbook! d5 attacks the pinned knight with a 1-point pawn — Black loses the knight.",
          explanation:
            "Always look to attack a pinned piece with a pawn first — it's the cheapest, most devastating follow-up.",
        },
      ],
    },
    {
      id: "l3-skewers-and-discoveries",
      levelId: 3,
      orderIndex: 3,
      slug: "skewers-and-discovered-attacks",
      title: "Skewers & Discovered Attacks",
      summary:
        "Force the opponent's king or queen out of the way with a skewer, or unveil a hidden battery with a discovered check.",
      estimatedMinutes: 6,
      steps: [
        {
          id: "l3-sd-1",
          type: "explain",
          title: "Skewer = Reverse Pin",
          instruction:
            "In a pin, the less valuable piece is in front. In a SKEWER, the MORE valuable piece (like the King or Queen) is in front and forced to step aside, exposing the piece behind it!",
          fen: "8/8/8/2k4r/8/8/8/R5K1 w - - 0 1",
          orientation: "white",
          arrows: [{ orig: "a1", dest: "a5", brush: "green" }],
          explanation:
            "Always look for enemy Kings, Queens, and Rooks aligned on the same rank, file, or diagonal.",
        },
        {
          id: "l3-sd-2",
          type: "find_best",
          title: "Deliver a Rank Skewer",
          instruction:
            "Black's king on c5 and rook on h5 sit on the 5th rank. Skewer them from the left with your rook so the king shields your rook!",
          fen: "8/8/8/2k4r/8/8/8/R5K1 w - - 0 1",
          orientation: "white",
          expectedMoves: ["a1a5"],
          wrongMoveHint:
            "Give check along the 5th rank from a5 (Ra5+)! Black's own king blocks their rook from taking you, and must step aside!",
          successMessage:
            "Clean skewer! After the king steps away, Rxh5 wins the full rook.",
          explanation:
            "Ra5+ forces the king off the 5th rank, winning the unprotected rook on h5.",
        },
        {
          id: "l3-sd-3",
          type: "find_best",
          title: "Discovered Check Wins the Queen",
          instruction:
            "Your rook on e1 is lined up behind your knight on e4 aimed directly at Black's king on e8. Jump the knight to capture Black's queen while unveiling check!",
          fen: "4k3/8/8/2q5/4N3/8/8/4R1K1 w - - 0 1",
          orientation: "white",
          expectedMoves: ["e4c5"],
          wrongMoveHint:
            "Move the e4 knight directly onto c5 (Nxc5+) — capturing the queen with discovered check!",
          successMessage:
            "Devastating! Nxc5+ captures the queen WITH discovered check from your e1 rook!",
          explanation:
            "When a friendly piece sits between your rook/bishop/queen and the enemy king, moving that blocker creates a free move with check.",
        },
      ],
    },
  ],
  puzzles: [
    {
      id: "p3-1",
      levelId: 3,
      title: "Royal Knight Fork",
      fen: "q3k3/8/8/1N6/8/8/4P3/4K3 w - - 0 1",
      solutionMoves: ["b5c7", "e8d7", "c7a8"],
      rating: 920,
      motifs: ["fork", "knight_fork"],
      explanation: "Nc7+ forks the Black king on e8 and the queen on a8, winning the queen cleanly.",
      goal: "win",
    },
    {
      id: "p3-2",
      levelId: 3,
      title: "Triple Family Fork on c7",
      fen: "r3k2r/ppp2ppp/4q3/1N6/8/8/PPP2PPP/R2Q1RK1 w kq - 0 1",
      solutionMoves: ["b5c7"],
      rating: 940,
      motifs: ["fork", "knight_fork"],
      explanation: "Nc7+! The ultimate family fork attacking Black's king (e8), queen (e6), and rook (a8) all at once!",
      goal: "win",
    },
    {
      id: "p3-3",
      levelId: 3,
      title: "Fifth-Rank Rook Skewer",
      fen: "8/8/8/2k4r/8/8/8/R5K1 w - - 0 1",
      solutionMoves: ["a1a5", "c5b6", "a5h5"],
      rating: 930,
      motifs: ["skewer"],
      explanation: "Ra5+ skewers Black's king on c5 and rook on h5, winning the rook cleanly.",
      goal: "win",
    },
    {
      id: "p3-4",
      levelId: 3,
      title: "Discovered Check Captures Queen",
      fen: "4k3/8/8/2q5/4N3/8/8/4R1K1 w - - 0 1",
      solutionMoves: ["e4c5"],
      rating: 950,
      motifs: ["discovered_check"],
      explanation: "Nxc5+ captures Black's queen while unveiling check from the e1 rook.",
      goal: "win",
    },
    {
      id: "p3-5",
      levelId: 3,
      title: "Attack the Pinned Knight",
      fen: "r1b1k2r/1pp2ppp/2n5/pB2p3/3PP3/5N2/PPP2PPP/R3K2R w KQkq - 0 1",
      solutionMoves: ["d4d5"],
      rating: 960,
      motifs: ["pin"],
      explanation: "d5! Attacks the c6 knight while it is absolutely pinned to the e8 king.",
      goal: "win",
    },
    {
      id: "p3-6",
      levelId: 3,
      title: "Diagonal Bishop Skewer",
      fen: "8/5k1p/6p1/8/2r5/8/5PBP/6K1 w - - 0 1",
      solutionMoves: ["g2d5", "f7f6", "d5c4"],
      rating: 960,
      motifs: ["skewer"],
      explanation: "Bd5+! Skewers Black's king on f7 and rook on c4 along the a2-g8 diagonal!",
      goal: "win",
    },
    {
      id: "p3-7",
      levelId: 3,
      title: "Queen Fork Wins the Rook",
      fen: "4r1k1/6p1/7p/8/r7/3Q3P/5PP1/6K1 w - - 0 1",
      solutionMoves: ["d3b3", "g8h8", "b3a4"],
      rating: 980,
      motifs: ["fork", "queen_fork"],
      explanation: "Qb3+! Checks Black's king on g8 while simultaneously attacking the unprotected rook on a4!",
      goal: "win",
    },
    {
      id: "p3-8",
      levelId: 3,
      title: "Pin the Rook to the King",
      fen: "r5k1/p5pp/8/3r4/8/8/2B2PPP/5RK1 w - - 0 1",
      solutionMoves: ["c2b3"],
      rating: 970,
      motifs: ["pin"],
      explanation: "Bb3! Pins Black's d5 rook to the g8 king along the a2-g8 diagonal, winning the exchange cleanly.",
      goal: "win",
    },
    {
      id: "p3-9",
      levelId: 3,
      title: "Knight Fork on Rook & King",
      fen: "r3k2r/ppp2ppp/2n5/1N6/8/8/PPP2PPP/R3K2R w KQkq - 0 1",
      solutionMoves: ["b5c7"],
      rating: 960,
      motifs: ["fork", "knight_fork"],
      explanation: "Nc7+ forks Black's king on e8 and rook on a8!",
      goal: "win",
    },
    {
      id: "p3-10",
      levelId: 3,
      title: "Double Check Checkmate",
      fen: "3rkb2/3p1p2/3P4/8/4N3/8/8/4R1K1 w - - 0 1",
      solutionMoves: ["e4f6"],
      rating: 1000,
      motifs: ["discovered_check", "double_check", "mate_in_1"],
      explanation: "Nf6#! Double check from both the knight and the e1 rook — Black can neither capture nor block two checks at once!",
      goal: "mate",
    },
  ],
};
