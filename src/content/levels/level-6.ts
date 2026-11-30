import type { LevelDef } from "../types";

export const LEVEL_6: LevelDef = {
  id: 6,
  slug: "level-6-positional-foundations",
  orderIndex: 6,
  title: "Positional Foundations & Pawn Structure",
  eloMin: 1300,
  eloMax: 1425,
  description:
    "When there is no immediate tactic, outplay your opponent strategically using outposts, good vs. bad bishops, open files, 7th-rank rooks, and healthy pawn structures.",
  objectives: [
    "Plant knights on permanent central outposts that enemy pawns can never kick away",
    "Distinguish good bishops from bad bishops and trade off your worst minor piece",
    "Seize open files, invade the 7th rank, and create or blockade passed and isolated pawns",
  ],
  masteryCriteria: {
    minPuzzleAccuracy: 0.75,
    minPuzzlesAttempted: 8,
    requireSparringWin: true,
  },
  sparringConfig: {
    targetElo: 1375,
    coachFocus:
      "Improving your worst-placed piece, seizing open files and outposts, and avoiding unnecessary pawn weaknesses.",
    thematicPositions: [
      {
        name: "Carlsbad Positional Structure",
        fen: "r2q1rk1/pp1nbppp/2p1pn2/3p4/2PP4/2N2NP1/PP2PPBP/R1BQ1RK1 w - - 0 9",
        playerColor: "w",
        focus: "Improve piece harmony, control central squares, and plan structural breaks.",
      },
    ],
  },
  lessons: [
    {
      id: "l6-outposts",
      levelId: 6,
      orderIndex: 1,
      slug: "weak-squares-and-outposts",
      title: "Weak Squares & Outposts",
      summary:
        "Pawns never move backward — learn how to spot permanent 'holes' in your opponent's camp and anchor a monster knight there.",
      estimatedMinutes: 6,
      steps: [
        {
          id: "l6-out-1",
          type: "explain",
          title: "What Is an Outpost?",
          instruction:
            "An outpost is a square in enemy territory (usually on the 5th or 6th rank) protected by your own pawn that NO enemy pawn can ever attack.",
          fen: "r2q1rk1/pp2b1pp/2p1pn2/3p1p2/3P4/2N1PN2/PP3PPP/R2Q1RK1 w - - 0 11",
          orientation: "white",
          arrows: [{ orig: "f3", dest: "e5", brush: "green" }],
          explanation:
            "A knight anchored on an outpost like e5 or d5 radiates pressure across 8 squares and often dominates an entire bishop or rook.",
        },
        {
          id: "l6-out-2",
          type: "play_move",
          title: "Anchor the Outpost Knight",
          instruction:
            "Black has pushed both the d-pawn (d5) and f-pawn (f5) past the 6th rank, so NO Black pawn can ever attack e5! Leap your f3 knight onto the permanent central e5 outpost.",
          fen: "r2q1rk1/pp2b1pp/2p1pn2/3p1p2/3P4/2N1PN2/PP3PPP/R2Q1RK1 w - - 0 11",
          orientation: "white",
          arrows: [{ orig: "f3", dest: "e5", brush: "green" }],
          expectedMoves: ["f3e5"],
          wrongMoveHint:
            "Plant your f3 knight right on the central e5 outpost!",
          successMessage:
            "Dominant! The e5 knight can never be chased by a pawn and cuts Black's board in half.",
          explanation:
            "Before pushing a pawn, always ask what squares you are leaving permanently undefended behind it.",
        },
        {
          id: "l6-out-3",
          type: "quiz",
          title: "Why Pawns Create Permanent Weaknesses",
          instruction:
            "Why is pushing pawns carelessly in front of your pieces riskier than moving a knight or bishop?",
          fen: "r2q1rk1/pp2b1pp/2p1pn2/3p1p2/3P4/2N1PN2/PP3PPP/R2Q1RK1 w - - 0 11",
          orientation: "white",
          quizOptions: [
            "Pawns can never move backward, so every square they abandon can become a permanent enemy outpost",
            "Pawns are worth more points than knights",
            "Moving pawns disables castling",
            "Pawns cannot capture toward the center",
          ],
          correctOptionIndex: 0,
          explanation:
            "Piece moves are reversible; pawn moves permanently change the skeleton of the position.",
        },
      ],
    },
    {
      id: "l6-bishops-and-files",
      levelId: 6,
      orderIndex: 2,
      slug: "good-vs-bad-bishops-and-open-files",
      title: "Good vs. Bad Bishops & 7th-Rank Rooks",
      summary:
        "Put your pawns on the opposite color of your bishop, and double your rooks on open files to invade the 7th rank.",
      estimatedMinutes: 6,
      steps: [
        {
          id: "l6-bf-1",
          type: "explain",
          title: "Good Bishop vs. Bad Bishop",
          instruction:
            "A 'bad' bishop is trapped behind its own fixed pawns sitting on the same color squares. A 'good' bishop slices freely between pawns on the opposite color!",
          fen: "6k1/pp3ppp/2p5/3p4/3P4/2P5/PP3PPP/2R3K1 w - - 0 1",
          orientation: "white",
          arrows: [{ orig: "c1", dest: "e1", brush: "green" }],
          explanation:
            "Meanwhile, rooks crave OPEN files (no pawns) and the 7th rank, where they feast on undefended enemy pawns and trap the king.",
        },
        {
          id: "l6-bf-2",
          type: "play_move",
          title: "Seize the Only Open File",
          instruction:
            "The e-file is completely open. Swing your rook from c1 to e1 to take control of the open highway!",
          fen: "2r3k1/pp3ppp/2p5/3p4/3P4/2P5/PP3PPP/2R3K1 w - - 0 1",
          orientation: "white",
          arrows: [{ orig: "c1", dest: "e1", brush: "green" }],
          expectedMoves: ["c1e1"],
          wrongMoveHint:
            "Move your rook onto the open e-file (c1 to e1) to threaten Re7!",
          successMessage:
            "Great! Seizing the open file lets your rook invade the 7th rank next.",
          explanation:
            "Rooks belong on open files — whoever gets there first often invades the 7th rank with devastating force.",
        },
        {
          id: "l6-bf-3",
          type: "quiz",
          title: "Improving a Bad Bishop",
          instruction:
            "If all your central pawns are locked on dark squares and you have a dark-squared bishop trapped behind them, what is your best strategic plan?",
          fen: "6k1/pp3ppp/2p5/3p4/3P4/2P5/PP3PPP/6K1 w - - 0 1",
          orientation: "white",
          quizOptions: [
            "Trade off your bad bishop for an active enemy piece, or get it outside the pawn chain before locking the pawns",
            "Keep the bad bishop forever and trade away your knights",
            "Push more pawns onto dark squares",
            "Avoid trading anything until move 50",
          ],
          correctOptionIndex: 0,
          explanation:
            "Exchanging your bad bishop for your opponent's good bishop or knight instantly solves your biggest positional problem.",
        },
      ],
    },
    {
      id: "l6-pawn-structure",
      levelId: 6,
      orderIndex: 3,
      slug: "pawn-structures-passed-and-isolated",
      title: "Pawn Structures: Passed, Isolated & Doubled Pawns",
      summary:
        "Learn why passed pawns must be pushed, how to blockade isolated pawns, and when to strike with a timely pawn break.",
      estimatedMinutes: 6,
      steps: [
        {
          id: "l6-ps-1",
          type: "explain",
          title: "The Three Key Pawn Features",
          instruction:
            "1. Passed Pawn (no enemy pawns can stop it): a huge asset! 2. Isolated Pawn (no friendly pawns on adjacent files): must be defended by pieces, and the square directly in front of it is a dream outpost for your opponent. 3. Doubled Pawns: often rigid, though they can open a file for your rook.",
          fen: "4r1k1/pp3ppp/8/3p4/8/2N5/PP3PPP/3R2K1 w - - 0 1",
          orientation: "white",
          arrows: [{ orig: "c3", dest: "d5", brush: "green" }],
          explanation:
            "Against an isolated queen's pawn (IQP on d5), blockade the square directly in front of it (d4) and trade minor pieces toward a winning endgame!",
        },
        {
          id: "l6-ps-2",
          type: "find_best",
          title: "Win the Isolated Pawn Safely",
          instruction:
            "Black just attacked your c3 knight with ...b4 while leaving their isolated d5 pawn undefended. Capture the isolated pawn WITHOUT blundering back-rank mate (Re1#)!",
          fen: "4r1k1/5ppp/6n1/3p4/1p6/1PN5/P4PPP/3R2K1 w - - 0 1",
          orientation: "white",
          expectedMoves: ["c3d5"],
          wrongMoveHint:
            "Capture the isolated d5 pawn with your KNIGHT (Nxd5)! Taking with the rook (Rxd5??) lets Black deliver back-rank checkmate with Re1#!",
          successMessage:
            "Sharp! Nxd5 saves your knight, wins the isolated pawn, and keeps your d1 rook guarding the back rank against Re1#!",
          explanation:
            "Positional play and tactical alertness always go hand in hand: Nxd5 wins the pawn safely while Rxd5?? walks into Re1#!",
        },
        {
          id: "l6-ps-3",
          type: "quiz",
          title: "How to Fight an Isolated Pawn",
          instruction:
            "What is the classic positional strategy when your opponent has an isolated pawn on d5?",
          fen: "4r1k1/5ppp/6n1/3p4/1p6/1PN5/P4PPP/3R2K1 w - - 0 1",
          orientation: "white",
          quizOptions: [
            "Blockade the square in front of it (d4), trade minor pieces, and target the isolated pawn in the endgame",
            "Allow it to advance to d4 freely",
            "Sacrifice a rook for it immediately",
            "Ignore the center and push your a- and h-pawns",
          ],
          correctOptionIndex: 0,
          explanation:
            "Every trade reduces the opponent's dynamic attacking potential while leaving their isolated pawn weaker and easier to win in the endgame.",
        },
      ],
    },
  ],
  puzzles: [
    {
      id: "p6-1",
      levelId: 6,
      title: "Take the Isolated Pawn Safely (Avoid Back-Rank Trap)",
      fen: "4r1k1/5ppp/6n1/3p4/1p6/1PN5/P4PPP/3R2K1 w - - 0 1",
      solutionMoves: ["c3d5"],
      rating: 1320,
      motifs: ["isolated_pawn", "back_rank_defense"],
      explanation: "Nxd5 saves the c3 knight and wins the isolated pawn safely! Rxd5?? would blunder Re1#.",
      goal: "win",
    },
    {
      id: "p6-2",
      levelId: 6,
      title: "Seventh-Rank Invasion Wins Material",
      fen: "2r3k1/pp3ppp/8/8/8/8/PP3PPP/2R3K1 w - - 0 1",
      solutionMoves: ["c1c8"],
      rating: 1300,
      motifs: ["open_file", "back_rank_mate"],
      explanation: "Rxc8# punishes the undefended back rank on the open c-file!",
      goal: "mate",
    },
    {
      id: "p6-3",
      levelId: 6,
      title: "Outpost Knight Fork on d6",
      fen: "r1b2rk1/pp2qppp/8/2pN4/8/8/PPP2PPP/R2Q1RK1 w - - 0 1",
      solutionMoves: ["d5e7"],
      rating: 1340,
      motifs: ["outpost", "fork"],
      explanation: "Nxe7+ wins Black's queen cleanly from the dominant d5 outpost!",
      goal: "win",
    },
    {
      id: "p6-4",
      levelId: 6,
      title: "Passed Pawn Promotion Tactic",
      fen: "3r2k1/1P3ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
      solutionMoves: ["d1d8"],
      rating: 1330,
      motifs: ["passed_pawn", "back_rank_mate"],
      explanation: "Rxd8# delivers checkmate while the b7 passed pawn ties down Black!",
      goal: "mate",
    },
    {
      id: "p6-5",
      levelId: 6,
      title: "Weak Dark Squares Outpost Fork",
      fen: "2b2rk1/pp1q1p1p/2p3p1/3p4/3PN3/2P5/PP2QPPP/5RK1 w - - 0 1",
      solutionMoves: ["e4f6"],
      rating: 1360,
      motifs: ["weak_squares", "outpost", "fork"],
      explanation: "Nf6+! Exploits the dark-square holes left by ...g6, forking Black's king and queen!",
      goal: "win",
    },
    {
      id: "p6-6",
      levelId: 6,
      title: "Capture the Trapped Bad Bishop",
      fen: "4k3/ppp2ppp/8/8/1b6/2P2N2/PP3PPP/4K3 w - - 0 1",
      solutionMoves: ["c3b4"],
      rating: 1310,
      motifs: ["trapped_piece"],
      explanation: "cxb4 wins Black's stray bishop cleanly!",
      goal: "win",
    },
    {
      id: "p6-7",
      levelId: 6,
      title: "Seventh-Rank Rook Cuts Off the King",
      fen: "6k1/1R4pp/8/8/8/8/R5PP/6K1 w - - 0 1",
      solutionMoves: ["a2a8"],
      rating: 1360,
      motifs: ["seventh_rank", "back_rank_mate"],
      explanation: "Ra8#! The rook on the 7th rank cuts off f7, turning Ra8 into instant checkmate.",
      goal: "mate",
    },
    {
      id: "p6-8",
      levelId: 6,
      title: "Push the Passed Pawn Against a Pinned Bishop",
      fen: "4r1k1/pp2bppp/8/q2P4/8/2N5/PP2QPPP/4R1K1 w - - 0 1",
      solutionMoves: ["d5d6"],
      rating: 1380,
      motifs: ["passed_pawn", "pin"],
      explanation: "d6! Advances the passed pawn directly into Black's e7 bishop while it is pinned to the e8 rook!",
      goal: "win",
    },
    {
      id: "p6-9",
      levelId: 6,
      title: "Exploit Weak Dark Squares",
      fen: "5rk1/5p1p/6pQ/8/8/5N2/5PPP/6K1 w - - 0 1",
      solutionMoves: ["f3g5"],
      rating: 1400,
      motifs: ["weak_squares", "mating_net"],
      explanation: "Ng5! Threatens Qxh7# with unstoppable dark-square control.",
      goal: "win",
    },
    {
      id: "p6-10",
      levelId: 6,
      title: "Attack the Pinned Knight on the Open d-File",
      fen: "3r2k1/pp3pp1/7p/3n4/8/N3P2P/PP3PP1/3R2K1 w - - 0 1",
      solutionMoves: ["e3e4"],
      rating: 1390,
      motifs: ["pin", "open_file"],
      explanation: "e4! Attacks Black's d5 knight while it is pinned to the undefended d8 rook on the open d-file!",
      goal: "win",
    },
  ],
};
