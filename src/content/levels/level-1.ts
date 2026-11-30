import type { LevelDef } from "../types";

export const LEVEL_1: LevelDef = {
  id: 1,
  slug: "level-1-special-moves-and-vision",
  orderIndex: 1,
  title: "Special Moves, Board Vision & Blunder Prevention",
  eloMin: 600,
  eloMax: 750,
  description:
    "Master the special rules of Castling and En Passant, then build bulletproof board vision to stop hanging pieces and spot instant 1-move checkmates.",
  objectives: [
    "Castle kingside and queenside accurately, including all check and movement edge cases",
    "Execute En Passant on the exact legal turn and spot tactical en passant captures",
    "Spot undefended (hanging) pieces and count attackers vs. defenders before trading",
    "Apply the CCT Checklist (Checks, Captures, Threats) and deliver 1-move checkmates",
  ],
  masteryCriteria: {
    minPuzzleAccuracy: 0.75,
    minPuzzlesAttempted: 8,
    requireSparringWin: true,
  },
  sparringConfig: {
    targetElo: 700,
    coachFocus:
      "Castling early, spotting en passant opportunities, avoiding hanging pieces, and capturing undefended enemy pieces.",
    thematicPositions: [
      {
        name: "Standard Opening",
        fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
        playerColor: "w",
        focus: "Castle early and keep every piece defended.",
      },
      {
        name: "Ready to Castle",
        fen: "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
        playerColor: "w",
        focus: "Castle kingside safely and look for loose pieces.",
      },
    ],
  },
  lessons: [
    {
      id: "l1-castling",
      levelId: 1,
      orderIndex: 1,
      slug: "mastering-castling",
      title: "Mastering Castling",
      summary:
        "Learn kingside and queenside castling, why it is the most efficient move in chess, and the 4 legality edge cases.",
      estimatedMinutes: 5,
      steps: [
        {
          id: "l1-castling-1",
          type: "explain",
          title: "Why Castling Matters",
          instruction:
            "Castling is the only move in chess that moves two pieces at once: your king slides two squares toward a rook, and the rook jumps over to the square beside the king.",
          fen: "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
          orientation: "white",
          arrows: [
            { orig: "e1", dest: "g1", brush: "green" },
            { orig: "h1", dest: "f1", brush: "blue" },
          ],
          explanation:
            "In one turn, castling tucks your king safely behind a wall of pawns AND activates your corner rook toward the center.",
        },
        {
          id: "l1-castling-2",
          type: "play_move",
          title: "Practice Kingside Castling (O-O)",
          instruction:
            "Move your white king two squares to the right (e1 to g1) to castle kingside.",
          fen: "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
          orientation: "white",
          arrows: [{ orig: "e1", dest: "g1", brush: "green" }],
          expectedMoves: ["e1g1"],
          wrongMoveHint:
            "Tap or drag the white king from e1 directly to g1 — the h1 rook will jump to f1 automatically.",
          successMessage:
            "Great! Your king is tucked safely on g1 and your rook is active on f1.",
          explanation:
            "Kingside castling (written O-O) puts the king on g1 and the rook on f1.",
        },
        {
          id: "l1-castling-3",
          type: "play_move",
          title: "Practice Queenside Castling (O-O-O)",
          instruction:
            "Now castle queenside by moving your white king two squares left (e1 to c1). Notice the a1 rook jumps all the way to d1!",
          fen: "r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 6 8",
          orientation: "white",
          arrows: [{ orig: "e1", dest: "c1", brush: "green" }],
          expectedMoves: ["e1c1"],
          wrongMoveHint:
            "Move your king two squares to the left (e1 to c1) to castle queenside.",
          successMessage:
            "Nice! Queenside castling puts your rook immediately onto the central d-file.",
          explanation:
            "Queenside castling (O-O-O) moves the king two squares left to c1 and hops the a1 rook to d1.",
        },
        {
          id: "l1-castling-4",
          type: "quiz",
          title: "The Castling Legality Rules",
          instruction:
            "Look at Black's bishop on a6 cutting across the a6-f1 diagonal. Why is kingside castling (O-O) ILLEGAL for White here?",
          fen: "r3k2r/ppp2ppp/b1n2n2/3pp3/3P4/2N1BN2/PPPQ1PPP/R3K2R w KQkq - 0 9",
          orientation: "white",
          arrows: [{ orig: "a6", dest: "f1", brush: "red" }],
          quizOptions: [
            "Because you cannot castle through an attacked square (f1 is attacked by the a6 bishop)",
            "Because the rook on h1 is on a light square",
            "Because queens are still on the board",
            "Because Black has not castled yet",
          ],
          correctOptionIndex: 0,
          explanation:
            "You can NEVER castle (1) if the king or chosen rook already moved, (2) with pieces in between, (3) while in check, or (4) through or into check. Here f1 is attacked!",
        },
        {
          id: "l1-castling-5",
          type: "play_move",
          title: "Choose the Legal Side to Castle",
          instruction:
            "Since Black's a6 bishop blocks kingside castling through f1, get your king safe by castling queenside (O-O-O).",
          fen: "r3k2r/ppp2ppp/b1n2n2/3pp3/3P4/2N1BN2/PPPQ1PPP/R3K2R w KQkq - 0 9",
          orientation: "white",
          arrows: [{ orig: "a6", dest: "f1", brush: "red" }],
          expectedMoves: ["e1c1"],
          wrongMoveHint:
            "Kingside castling is blocked on f1 — try castling queenside (e1 to c1) instead!",
          successMessage:
            "Spot on! Even when one side is blocked by an enemy piece, the other side can still be completely legal.",
          explanation:
            "A rook can pass through an attacked square (like b1 on queenside castling), as long as the KING never starts in, passes through, or lands in check.",
        },
      ],
    },
    {
      id: "l1-en-passant",
      levelId: 1,
      orderIndex: 2,
      slug: "en-passant-and-pawn-rules",
      title: "En Passant & Special Pawn Tactics",
      summary:
        "Understand why En Passant exists, when it is legal, its strict immediate-turn rule, and how to use it tactically.",
      estimatedMinutes: 5,
      steps: [
        {
          id: "l1-ep-1",
          type: "explain",
          title: "What Is En Passant?",
          instruction:
            "White has a pawn on the 5th rank (e5). Black just pushed their d-pawn two squares from d7 to d5 to try to sneak past e5 without being captured.",
          fen: "rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3",
          orientation: "white",
          arrows: [
            { orig: "e5", dest: "d6", brush: "green" },
            { orig: "d5", brush: "red" },
          ],
          explanation:
            "En passant ('in passing') lets your pawn capture the enemy pawn AS IF it had only moved one square to d6 — your pawn lands on d6 and the d5 pawn disappears!",
        },
        {
          id: "l1-ep-2",
          type: "play_move",
          title: "Capture En Passant",
          instruction:
            "Black just played d7-d5. Capture the d5 pawn en passant by moving your e5 pawn diagonally to d6!",
          fen: "rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3",
          orientation: "white",
          arrows: [{ orig: "e5", dest: "d6", brush: "green" }],
          expectedMoves: ["e5d6"],
          wrongMoveHint:
            "Move the white pawn on e5 diagonally to the empty square d6 to capture the black d5 pawn en passant.",
          successMessage:
            "Clean! Your pawn moved to d6 and removed Black's d5 pawn in passing.",
          explanation:
            "Remember the three requirements: (1) your pawn is on your 5th rank (4th for Black), (2) the adjacent enemy pawn just moved TWO squares, and (3) you capture IMMEDIATELY.",
        },
        {
          id: "l1-ep-3",
          type: "quiz",
          title: "The 'Use It or Lose It' Timing Rule",
          instruction:
            "Suppose White plays Nf3 instead of exd6 right now, and Black replies Nc6. Can White still capture the d5 pawn en passant on the next turn?",
          fen: "rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3",
          orientation: "white",
          arrows: [{ orig: "e5", dest: "d6", brush: "yellow" }],
          quizOptions: [
            "No — en passant is ONLY legal on the very next turn immediately after the two-square push",
            "Yes — as long as neither pawn moves",
            "Yes — for up to three turns",
            "Only if the king has already castled",
          ],
          correctOptionIndex: 0,
          explanation:
            "If you don't capture en passant on the immediately following move, the right vanishes forever!",
        },
        {
          id: "l1-ep-4",
          type: "find_best",
          title: "Tactical En Passant Discovered Check & Fork",
          instruction:
            "Black just pushed d7-d5 to block your a2 bishop's check — leaving their queen on e7! Capture en passant to unleash a discovered check AND fork Black's queen!",
          fen: "6k1/4q1pp/8/3pP3/8/8/B5PP/6K1 w - d6 0 1",
          orientation: "white",
          arrows: [
            { orig: "a2", dest: "g8", brush: "blue" },
            { orig: "e5", dest: "d6", brush: "green" },
          ],
          expectedMoves: ["e5d6"],
          wrongMoveHint:
            "Capture d5 en passant (e5 to d6)! That opens discovered check from your a2 bishop while your d6 pawn attacks Black's queen on e7!",
          successMessage:
            "Devastating! exd6+ unleashes discovered check AND wins Black's queen on the very next move!",
          explanation:
            "En passant can simultaneously open a hidden check and place your pawn onto a devastating attacking square.",
        },
      ],
    },
    {
      id: "l1-hanging-pieces",
      levelId: 1,
      orderIndex: 3,
      slug: "board-vision-hanging-pieces",
      title: "Board Vision & Hanging Pieces",
      summary:
        "Learn piece values, spot undefended pieces instantly, and count attackers vs. defenders before every trade.",
      estimatedMinutes: 6,
      steps: [
        {
          id: "l1-hp-1",
          type: "explain",
          title: "Loose Pieces Drop Off (LPDO)",
          instruction:
            "The fastest way to climb from 600 to 900 Elo is eliminating one-move blunders. Memorize the piece scale: Pawn = 1, Knight = 3, Bishop = 3, Rook = 5, Queen = 9.",
          fen: "r1bqkb1r/pppp1ppp/2n5/4n3/4P3/2N2N2/PPPP1PPP/R1BQKB1R w KQkq - 0 5",
          orientation: "white",
          arrows: [{ orig: "f3", dest: "e5", brush: "green" }],
          explanation:
            "An undefended piece ('hanging piece') can be captured for free. Before choosing your own move, always check if your opponent left a piece hanging — and check that your move doesn't leave one of yours hanging!",
        },
        {
          id: "l1-hp-2",
          type: "find_best",
          title: "Punish an Undefended Piece",
          instruction:
            "Black left a minor piece completely undefended in the center. Capture the free piece!",
          fen: "r1bqkb1r/pppp1ppp/2n5/4n3/4P3/2N2N2/PPPP1PPP/R1BQKB1R w KQkq - 0 5",
          orientation: "white",
          expectedMoves: ["f3e5"],
          wrongMoveHint:
            "Look at Black's knight on e5 — zero black pieces defend it! Your f3 knight can take it for free.",
          successMessage:
            "Easy +3 material! Always scan your opponent's last move to see if they left a piece undefended.",
          explanation:
            "Nxe5 wins a full knight with zero compensation for Black.",
        },
        {
          id: "l1-hp-3",
          type: "quiz",
          title: "Counting Attackers vs. Defenders",
          instruction:
            "Your rook (5) and knight (3) both attack an enemy bishop (3) on d5, which is defended only by a black pawn (1). Should you capture with the knight first?",
          fen: "4k3/ppp2ppp/8/3b4/8/2N5/PPP2PPP/3R2K1 w - - 0 1",
          orientation: "white",
          arrows: [
            { orig: "c3", dest: "d5", brush: "green" },
            { orig: "d1", dest: "d5", brush: "blue" },
          ],
          quizOptions: [
            "Yes — if you trade Knights/Bishops evenly and win an extra piece, lead with the lowest-value attacker (Knight first, then Rook)",
            "No — always capture with your Rook first",
            "Neither — never capture defended pieces",
            "Only capture if the King is in check",
          ],
          correctOptionIndex: 0,
          explanation:
            "When attackers outnumber defenders (2 vs. 1), capture with your LEAST valuable attacker first (Nxd5 -> if opponent recaptures, Rxd5 wins material!). Never lead with a Rook when a Knight can go first.",
        },
        {
          id: "l1-hp-4",
          type: "find_best",
          title: "Win a Hanging Queen",
          instruction:
            "Before making a quiet developing move, scan the whole board! Black's queen just walked onto an undefended square.",
          fen: "rnb1kbnr/pppp1ppp/8/4p3/4P2q/3P1N2/PPP2PPP/RNBQKB1R w KQkq - 1 4",
          orientation: "white",
          expectedMoves: ["f3h4"],
          wrongMoveHint:
            "Look at h4 — Black's queen is completely undefended and your f3 knight attacks h4!",
          successMessage:
            "Boom! Nxh4 wins the queen cleanly. Never go on autopilot without scanning captures!",
          explanation:
            "Knights move in an L-shape and frequently ambush carelessly placed queens.",
        },
      ],
    },
    {
      id: "l1-cct-and-mates",
      levelId: 1,
      orderIndex: 4,
      slug: "cct-checklist-and-one-move-mates",
      title: "The CCT Checklist & 1-Move Checkmates",
      summary:
        "Build the universal Checks-Captures-Threats habit and recognize the most common 1-move checkmate patterns.",
      estimatedMinutes: 5,
      steps: [
        {
          id: "l1-cct-1",
          type: "explain",
          title: "The CCT Habit",
          instruction:
            "On every single turn, ask yourself three questions in order: 1. What CHECKS do I have? 2. What CAPTURES do I have? 3. What THREATS does my opponent have?",
          fen: "6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1",
          orientation: "white",
          arrows: [{ orig: "e1", dest: "e8", brush: "green" }],
          explanation:
            "Checking forcing moves first (Checks -> Captures -> Threats) ensures you never miss an instant checkmate or a free piece.",
        },
        {
          id: "l1-cct-2",
          type: "find_best",
          title: "Back-Rank Checkmate",
          instruction:
            "Black's king is trapped behind its own pawns on f7, g7, and h7. Deliver checkmate in one move!",
          fen: "6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1",
          orientation: "white",
          expectedMoves: ["e1e8"],
          wrongMoveHint:
            "Scan your checks first! Can your rook slide all the way to the 8th rank?",
          successMessage:
            "Checkmate! Re8# is the classic back-rank mate.",
          explanation:
            "When a castled king has no 'luft' (escape square) because all three shelter pawns remain unmoved, the back rank is fatally weak.",
        },
        {
          id: "l1-cct-3",
          type: "find_best",
          title: "Rook Ladder Mate",
          instruction:
            "Your rook on a7 already slices off the entire 7th rank. Use your second rook to deliver checkmate on the 8th rank!",
          fen: "3k4/R7/8/8/8/8/1R6/6K1 w - - 0 1",
          orientation: "white",
          expectedMoves: ["b2b8"],
          wrongMoveHint:
            "Keep the a7 rook cutting off the 7th rank and bring the b2 rook all the way to b8.",
          successMessage:
            "Checkmate! Two rooks working together push the enemy king to the edge effortlessly.",
          explanation:
            "In a ladder mate, one rook acts as a barrier while the second delivers the check on the next rank.",
        },
        {
          id: "l1-cct-4",
          type: "find_best",
          title: "Supported Queen Checkmate",
          instruction:
            "Your bishop on c4 eyes f7 and g8. Deliver checkmate in one move right in front of Black's king!",
          fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
          orientation: "white",
          expectedMoves: ["h5f7"],
          wrongMoveHint:
            "The f7 pawn is only defended by the king, while both your queen and c4 bishop attack f7!",
          successMessage:
            "Checkmate! Qxf7# is the famous Scholar's Mate pattern — now you know both how to spot it and (in Level 2) how to stop it!",
          explanation:
            "A queen protected by a bishop, knight, or king right next to the enemy king cuts off every escape square.",
        },
      ],
    },
  ],
  puzzles: [
    {
      id: "p1-1",
      levelId: 1,
      title: "Back-Rank Rook Checkmate",
      fen: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
      solutionMoves: ["d1d8"],
      rating: 620,
      motifs: ["back_rank_mate", "mate_in_1"],
      explanation: "Rd8# delivers back-rank checkmate because Black's own pawns trap the king on g8.",
      goal: "mate",
    },
    {
      id: "p1-2",
      levelId: 1,
      title: "Two-Rook Ladder Mate",
      fen: "4k3/R7/8/8/8/8/1R6/6K1 w - - 0 1",
      solutionMoves: ["b2b8"],
      rating: 620,
      motifs: ["ladder_mate", "mate_in_1"],
      explanation: "Rb8# completes the ladder mate while the a7 rook cuts off the entire 7th rank.",
      goal: "mate",
    },
    {
      id: "p1-3",
      levelId: 1,
      title: "En Passant Discovered Check Wins the Queen",
      fen: "5rk1/2q1p1pp/8/3pP3/8/8/B4PPP/3Q2K1 w - d6 0 1",
      solutionMoves: ["e5d6"],
      rating: 680,
      motifs: ["en_passant", "discovered_check"],
      explanation: "exd6+ captures en passant, opens discovered check from the a2 bishop, and attacks Black's queen on c7 simultaneously!",
      goal: "win",
    },
    {
      id: "p1-4",
      levelId: 1,
      title: "Free Center Knight",
      fen: "r1bqkb1r/pppp1ppp/2n5/4n3/4P3/2N2N2/PPPP1PPP/R1BQKB1R w KQkq - 0 5",
      solutionMoves: ["f3e5"],
      rating: 630,
      motifs: ["hanging_piece"],
      explanation: "Black's knight on e5 is completely undefended; Nxe5 wins a clean piece.",
      goal: "win",
    },
    {
      id: "p1-5",
      levelId: 1,
      title: "Scholar's Mate Pattern",
      fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
      solutionMoves: ["h5f7"],
      rating: 640,
      motifs: ["mate_in_1", "queen_mate"],
      explanation: "Qxf7# is checkmate because the c4 bishop protects the queen on f7.",
      goal: "mate",
    },
    {
      id: "p1-6",
      levelId: 1,
      title: "Queen & King Kiss of Death",
      fen: "5r1k/5p1p/5K2/8/8/8/8/6Q1 w - - 0 1",
      solutionMoves: ["g1g7"],
      rating: 630,
      motifs: ["mate_in_1", "queen_mate"],
      explanation: "Qg7# is the unique checkmate supported directly by the white king on f6.",
      goal: "mate",
    },
    {
      id: "p1-7",
      levelId: 1,
      title: "Black Back-Rank Strike",
      fen: "3r2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1",
      solutionMoves: ["d8d1"],
      rating: 640,
      motifs: ["back_rank_mate", "mate_in_1"],
      explanation: "Rd1# delivers an instant back-rank checkmate against White's boxed-in king.",
      goal: "mate",
    },
    {
      id: "p1-8",
      levelId: 1,
      title: "Capture the Loose Rook",
      fen: "6k1/5ppp/8/8/4r3/8/5PPP/4Q1K1 w - - 0 1",
      solutionMoves: ["e1e4"],
      rating: 650,
      motifs: ["hanging_piece"],
      explanation: "Qxe4 captures Black's completely undefended rook on e4 for free!",
      goal: "win",
    },
    {
      id: "p1-9",
      levelId: 1,
      title: "Punish the Undefended Rook on c5",
      fen: "r3k2r/pppq1ppp/2n2n2/2r1p3/4P3/2N1BN2/PPP2PPP/R2QKB1R w KQkq - 0 8",
      solutionMoves: ["e3c5"],
      rating: 660,
      motifs: ["hanging_piece"],
      explanation: "Bxc5 captures Black's undefended rook for free!",
      goal: "win",
    },
    {
      id: "p1-10",
      levelId: 1,
      title: "Rook & Bishop Corner Mate",
      fen: "6k1/5p1p/6p1/8/8/2B5/5PPP/4R1K1 w - - 0 1",
      solutionMoves: ["e1e8"],
      rating: 690,
      motifs: ["back_rank_mate", "mate_in_1"],
      explanation: "Re8# is checkmate because the c3 bishop controls g7 and h8!",
      goal: "mate",
    },
  ],
};
