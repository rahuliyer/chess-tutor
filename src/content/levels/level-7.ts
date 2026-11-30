import type { LevelDef } from "../types";

export const LEVEL_7: LevelDef = {
  id: 7,
  slug: "level-7-repertoire-and-plans",
  orderIndex: 7,
  title: "Opening Repertoire & Middlegame Plans",
  eloMin: 1425,
  eloMax: 1525,
  description:
    "Bridge the gap from Move 10 to Move 25 by connecting classic openings (Italian, Queen's Gambit, Sicilian, French) to concrete middlegame plans and prophylaxis.",
  objectives: [
    "Play the Italian/Ruy Lopez c3-d4 central break and knight maneuver (Nbd2-f1-g3)",
    "Execute the Queen's Gambit Carlsbad minority attack (b4-b5) and central breaks",
    "Practice prophylaxis ('What is my opponent threatening next?') before launching your own plan",
  ],
  masteryCriteria: {
    minPuzzleAccuracy: 0.75,
    minPuzzlesAttempted: 8,
    requireSparringWin: true,
  },
  sparringConfig: {
    targetElo: 1475,
    coachFocus:
      "Executing thematic pawn breaks (c3-d4, b4-b5, ...c5), prophylaxis against opponent threats, and harmonious middlegame plans.",
    thematicPositions: [
      {
        name: "Italian Giuoco Pianissimo",
        fen: "r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 w - - 0 7",
        playerColor: "w",
        focus: "Maneuver Nbd2-f1-g3 or prepare the d4 central break.",
      },
      {
        name: "Queen's Gambit Exchange Structure",
        fen: "r1bq1rk1/pp1nbppp/2p1pn2/3p4/2PP4/2N2N2/PP2PPPP/R1BQKB1R w KQ - 0 7",
        playerColor: "w",
        focus: "Control the c-file and prepare the queenside minority attack.",
      },
    ],
  },
  lessons: [
    {
      id: "l7-italian-plans",
      levelId: 7,
      orderIndex: 1,
      slug: "italian-and-ruy-lopez-plans",
      title: "Open Game Plans: Italian & Ruy Lopez",
      summary:
        "Understand the two signature White plans in 1. e4 e5: building a c3+d4 center and rerouting the queenside knight via Nbd2-f1-g3.",
      estimatedMinutes: 6,
      steps: [
        {
          id: "l7-it-1",
          type: "explain",
          title: "The c3-d4 Break & Knight Tour",
          instruction:
            "In both the Italian Game and the Ruy Lopez, c3 supports a strong d4 push in the center AND gives your light-squared bishop a cozy retreat on b3/c2.",
          fen: "r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 w - - 0 7",
          orientation: "white",
          arrows: [
            { orig: "b1", dest: "d2", brush: "green" },
            { orig: "d2", dest: "f1", brush: "blue" },
            { orig: "f1", dest: "g3", brush: "blue" },
          ],
          explanation:
            "Meanwhile, the b1 knight takes the famous 'Spanish Tour' (Nb1-d2-f1-g3 or e3) to leap into the f5 or d5 outposts!",
        },
        {
          id: "l7-it-2",
          type: "play_move",
          title: "Start the Classic Knight Maneuver",
          instruction:
            "Develop your b1 knight to d2 so it doesn't block the c3 pawn and can reroute via f1 to g3/f5!",
          fen: "r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 w - - 0 7",
          orientation: "white",
          arrows: [{ orig: "b1", dest: "d2", brush: "green" }],
          expectedMoves: ["b1d2"],
          wrongMoveHint:
            "Move Nb1 to d2 — it prepares Re1 and Nf1-g3 while keeping the c3 pawn flexible.",
          successMessage:
            "Classic grandmaster maneuvering! Next come Re1 and Nf1-g3.",
          explanation:
            "Understanding typical piece routes means you always have a constructive plan even in quiet positions.",
        },
        {
          id: "l7-it-3",
          type: "quiz",
          title: "Why c3 Before d4?",
          instruction:
            "In the Italian Game, why does White play c3 before pushing d4?",
          fen: "r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
          orientation: "white",
          quizOptions: [
            "So after exd4, White can recapture cxd4 keeping a broad pawn center on d4 + e4 (and giving the c4 bishop a retreat on c2/b3)",
            "To prepare queenside castling on move 5",
            "To trap Black's c5 bishop immediately",
            "Because knights cannot move to c3 in 1. e4 openings",
          ],
          correctOptionIndex: 0,
          explanation:
            "c3 turns d4 into a genuine central takeover backed by a pawn rather than a piece recapture.",
        },
      ],
    },
    {
      id: "l7-qgd-minority-attack",
      levelId: 7,
      orderIndex: 2,
      slug: "queens-gambit-and-minority-attack",
      title: "Queen's Gambit & the Minority Attack",
      summary:
        "Learn how to attack a larger group of enemy pawns with fewer pawns of your own (b4-b5) to shatter Black's queenside.",
      estimatedMinutes: 6,
      steps: [
        {
          id: "l7-qg-1",
          type: "explain",
          title: "What Is a Minority Attack?",
          instruction:
            "In the Queen's Gambit Exchange (Carlsbad structure), White has 2 queenside pawns (a, b) against Black's 3 (a, b, c). Pushing b2-b4-b5 forces a trade on c6, leaving Black with a permanently weak backward c6 pawn or isolated d5 pawn!",
          fen: "r2q1rk1/pp1nbppp/2p1pn2/3p4/3P4/2NB1N2/PP3PPP/R1BQR1K1 w - - 0 11",
          orientation: "white",
          arrows: [
            { orig: "b2", dest: "b4", brush: "green" },
            { orig: "b4", dest: "b5", brush: "blue" },
          ],
          explanation:
            "Once c6 is weakened, White piles rooks up the c-file and wins the structural target in the endgame.",
        },
        {
          id: "l7-qg-2",
          type: "play_move",
          title: "Launch the Minority Attack",
          instruction:
            "Start rolling your queenside pawn minority forward by pushing b2-b4 (heading for b5 to fracture Black's c6 pawn)!",
          fen: "r2q1rk1/pp1nbppp/2p1pn2/3p4/3P4/2NB1N2/PP3PPP/R1BQR1K1 w - - 0 11",
          orientation: "white",
          arrows: [{ orig: "b2", dest: "b4", brush: "green" }],
          expectedMoves: ["b2b4"],
          wrongMoveHint:
            "Advance b2-b4 to prepare b4-b5 and create a permanent weakness on c6.",
          successMessage:
            "Textbooks call this the Carlsbad Minority Attack — one of the cleanest long-term strategic plans in chess.",
          explanation:
            "Attacking a pawn chain's base (c6) with a minority of pawns creates lasting endgame weaknesses.",
        },
        {
          id: "l7-qg-3",
          type: "quiz",
          title: "Attacking the Base of a Pawn Chain",
          instruction:
            "In French Defense structures (White pawns on d4+e5 vs. Black pawns on d5+e6), which pawn break should Black ALWAYS aim for?",
          fen: "rnbqkbnr/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3",
          orientation: "black",
          arrows: [{ orig: "c7", dest: "c5", brush: "green" }],
          quizOptions: [
            "...c7-c5 to undermine the d4 base of White's pawn chain",
            "...a7-a5 to attack White's a2 pawn",
            "...h7-h5 to open the h-file on move 3",
            "...b7-b6 and never touching the center",
          ],
          correctOptionIndex: 0,
          explanation:
            "Nimzowitsch's classic rule: attack a pawn chain at its BASE! In the French, ...c5 (and later ...f6) strikes straight at d4 and e5.",
        },
      ],
    },
    {
      id: "l7-prophylaxis",
      levelId: 7,
      orderIndex: 3,
      slug: "prophylaxis-stopping-opponent-plans",
      title: "Prophylaxis: Stopping Your Opponent's Plan",
      summary:
        "Before rushing your own attack, ask 'What does my opponent want to play next?' and quietly neutralize their best idea first.",
      estimatedMinutes: 6,
      steps: [
        {
          id: "l7-pr-1",
          type: "explain",
          title: "Think for BOTH Sides",
          instruction:
            "Players under 1400 mostly think about their own moves. Club players (1500+) pause every turn and ask: 'If it were my opponent's turn again right now, what move would they love to play?'",
          fen: "r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 w - - 0 7",
          orientation: "white",
          arrows: [
            { orig: "h2", dest: "h3", brush: "green" },
            { orig: "c8", dest: "g4", brush: "red" },
          ],
          explanation:
            "A small prophylactic move like h3 (stopping ...Bg4 pinning your knight) or a4 (stopping ...b5) takes away your opponent's best counterplay before it ever starts.",
        },
        {
          id: "l7-pr-2",
          type: "play_move",
          title: "Prevent the Annoying Pin (...Bg4)",
          instruction:
            "Black's c8 bishop would love to jump to g4 and pin your f3 knight to the queen. Play a quiet prophylactic pawn move to stop ...Bg4 AND give your king luft!",
          fen: "r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 w - - 0 7",
          orientation: "white",
          arrows: [
            { orig: "h2", dest: "h3", brush: "green" },
            { orig: "c8", dest: "g4", brush: "red" },
          ],
          expectedMoves: ["h2h3"],
          wrongMoveHint:
            "Push h2-h3! It controls g4 (stopping ...Bg4) and prevents back-rank mates forever.",
          successMessage:
            "Smart prophylaxis! h3 keeps Black's c8 bishop passive and creates air for your king.",
          explanation:
            "Prophylaxis doesn't mean playing passively — it means removing your opponent's counterplay so your own plan runs smoothly.",
        },
        {
          id: "l7-pr-3",
          type: "quiz",
          title: "When to Play Prophylaxis",
          instruction:
            "You have a solid extra pawn in the middlegame with a safe king. Your opponent's only hope is opening a file with ...f5. What is the strongest mindset?",
          fen: "r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 w - - 0 7",
          orientation: "white",
          quizOptions: [
            "Prevent or neutralize ...f5 first (prophylaxis), then steadily convert your extra pawn with zero counterplay",
            "Ignore ...f5 completely and throw all your pawns at the opposite wing",
            "Offer a draw immediately because ...f5 looks scary",
            "Sacrifice your extra pawn back to simplify",
          ],
          correctOptionIndex: 0,
          explanation:
            "When you are ahead, denying counterplay is the quickest, cleanest path to victory.",
        },
      ],
    },
  ],
  puzzles: [
    {
      id: "p7-1",
      levelId: 7,
      title: "Italian Bxf7+ Decoy Fork",
      fen: "r1b1k2r/1pp2ppp/p4n2/2b1p3/2B1P1q1/5N2/PPPP1PPP/R1BQ1RK1 w kq - 0 7",
      solutionMoves: ["c4f7"],
      rating: 1440,
      motifs: ["opening_plan", "decoy", "fork"],
      explanation: "Bxf7+! If Black takes Kxf7, Nxe5+ forks Black's king and queen on g4!",
      goal: "win",
    },
    {
      id: "p7-2",
      levelId: 7,
      title: "Greek Gift Sacrifice on h7",
      fen: "r1bq1rk1/pppn1ppp/1b2p3/3pP3/3P4/2PB1N2/PP3PPP/R1BQ1RK1 w - - 0 9",
      solutionMoves: ["d3h7"],
      rating: 1480,
      motifs: ["greek_gift", "mating_attack"],
      explanation: "Bxh7+! With Black's bishop offside on b6 and no f6 knight defending h7, the Greek Gift tears open Black's king!",
      goal: "win",
    },
    {
      id: "p7-3",
      levelId: 7,
      title: "Sicilian Triple Fork on c7",
      fen: "r1b1k2r/pp1pbppp/q1n1pn2/1N6/4P3/2N5/PPP2PPP/R1BQKB1R w KQkq - 0 1",
      solutionMoves: ["b5c7"],
      rating: 1450,
      motifs: ["sicilian", "fork"],
      explanation: "Nc7+! Punishes Black's uncastled king and exposed c7 square by forking king, queen, and rook!",
      goal: "win",
    },
    {
      id: "p7-4",
      levelId: 7,
      title: "French Queen Check Fork on a4",
      fen: "r3k2r/pp3ppp/4pnq1/3p4/1bpP2b1/2N1P3/PP3PPP/R1BQKB1R w KQkq - 0 9",
      solutionMoves: ["d1a4"],
      rating: 1460,
      motifs: ["french", "fork"],
      explanation: "Qa4+! Checks Black's uncastled king while winning the loose bishop on b4!",
      goal: "win",
    },
    {
      id: "p7-5",
      levelId: 7,
      title: "Queen's Gambit c-File Discovered Attack",
      fen: "r4rk1/ppqbbppp/4p3/3n4/3P4/2N2N2/PP2BPPP/2RQ1RK1 w - - 0 1",
      solutionMoves: ["c3d5"],
      rating: 1490,
      motifs: ["queens_gambit", "discovered_attack", "fork"],
      explanation: "Nxd5! Captures Black's knight while unveiling the c1 rook onto Black's c7 queen — exd5?? loses the queen to Rxc7!",
      goal: "win",
    },
    {
      id: "p7-6",
      levelId: 7,
      title: "Ruy Lopez Open e-File Breakthrough",
      fen: "r1b1k2r/2p2ppp/p1n5/1p1pq3/4P3/3P4/PPP1BPPP/RNBQR1K1 w kq - 0 8",
      solutionMoves: ["e4d5"],
      rating: 1440,
      motifs: ["ruy_lopez", "pin"],
      explanation: "exd5! Attacks the c6 knight while exposing Black's queen along the open e-file (Qxd5?? loses to Bf3 winning the queen)!",
      goal: "win",
    },
    {
      id: "p7-7",
      levelId: 7,
      title: "Discovered Attack Wins the Queen",
      fen: "r1b2rk1/ppp2ppp/2n5/3q4/8/3BBN2/PPP2PPP/R2Q1RK1 w - - 0 1",
      solutionMoves: ["d3h7"],
      rating: 1470,
      motifs: ["discovered_attack", "discovered_check"],
      explanation: "Bxh7+! Gives check to Black's king while uncovering White's d1 queen to win Black's undefended queen on d5!",
      goal: "win",
    },
    {
      id: "p7-8",
      levelId: 7,
      title: "Italian Double Attack on h7 and f7",
      fen: "r1bq1rk1/ppp2ppp/2n5/n1b1p1N1/2B1P3/3P4/PPP2PPP/RNBQK2R w KQ - 0 8",
      solutionMoves: ["d1h5"],
      rating: 1500,
      motifs: ["italian", "mating_attack"],
      explanation: "Qh5! Threatens both Qxh7# and Nxf7 — with the c1 bishop backing up Ng5, Black's kingside collapses!",
      goal: "win",
    },
    {
      id: "p7-9",
      levelId: 7,
      title: "Carlsbad e-File Pin Wins the Bishop",
      fen: "r4rk1/pp2qppp/2n1b3/3p4/3P1P2/2N2N2/PP2Q1PP/R3R1K1 w - - 0 1",
      solutionMoves: ["f4f5"],
      rating: 1480,
      motifs: ["open_file", "pin"],
      explanation: "f5! Attacks Black's e6 bishop while it is pinned to the e7 queen along the open e-file, winning a full piece!",
      goal: "win",
    },
    {
      id: "p7-10",
      levelId: 7,
      title: "Stop the Back-Rank Counterplay",
      fen: "3r2k1/5ppp/8/8/8/5Q2/5PPP/3R2K1 w - - 0 1",
      solutionMoves: ["d1d8"],
      rating: 1430,
      motifs: ["prophylaxis", "back_rank_mate"],
      explanation: "Rxd8# wins immediately!",
      goal: "mate",
    },
  ],
};
