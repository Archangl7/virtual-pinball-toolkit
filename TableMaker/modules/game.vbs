' ---- TableMaker module: game (credits, players, balls, ball save, bonus, high score, DMD) ----
' Generalised from Exercises 46/47 (.agents/skills/vpx-fulldmd templates: displays.vbs, game-flow.vbs), whose flow
' follows the Aerosmith (Original 2021) pattern: credits kept with SaveValue, Start adds players during ball 1, each
' player's score kept between turns. B2S and DOF: cabinet and awards modules. The table's own rules (lamps, hot shot, skill shot,
' multiplier) are generated into TMRules* subs from the layout.
' The test copy sets tmTest (harness TMTestStart): a game starts by itself, balls never run out, and saved values go
' under <table>Test so the player's credits and high score are never touched.
Dim tmTest: tmTest = False
Dim SaveKey: SaveKey = "{{TABLE}}"
Dim FreePlay: FreePlay = False
Const MaxCredits = 99, MaxPlayers = 4
Dim BallsPerGame: BallsPerGame = {{BALLS}}
Dim BallSaveMs: BallSaveMs = {{BALL_SAVE_MS}}
Const BonusUnit = {{BONUS_UNIT}}, MaxMult = 5
Const EventMs = 1800, AttractPageMs = 3000
Const FlexAlignCenter = 4, FlexAlignTopLeft = 0, FlexAlignTopRight = 2
Dim Credits, HighScore, newHighScore, PlayerCount, CurrentPlayer, BallNumber, gameOver
' the player whose progress counts now, 1 to 4 (every table needs it, with or without a lock)
Function TMPlayerIdx(): If CurrentPlayer >= 1 And CurrentPlayer <= 4 Then TMPlayerIdx = CurrentPlayer Else TMPlayerIdx = 1
End Function
Dim PlayerScore(4)
Dim tmBonus, tmMult, ballSaveArmed, ballSaveUntil, lastAward, eventUntil, attractPage, attractNext
Dim dmdOn, FlexDMD, dmdLabels(3), dmdShown(3)

Function TMLoadNumber(ByVal name)
    Dim v
    v = LoadValue(SaveKey, name)
    If IsNumeric(v) Then TMLoadNumber = CLng(v) Else TMLoadNumber = CLng(0)
End Function

' Called from the table's _Init after the test hook.
Sub TMGameStartup()
    If tmTest Then SaveKey = SaveKey & "Test"
    Set KnockerPosition = Drain
    Credits = TMLoadNumber("Credits")
    If Credits > MaxCredits Then Credits = MaxCredits
    TMHSLoad   ' the high score list (modules/highscore.vbs)
    PlayerCount = 1: CurrentPlayer = 1: BallNumber = 1
    tmBonus = 0: tmMult = 1
    DmdInit
    BSInit
    ToggleGI 1
    TMRulesInit
    If tmTest Then
        StartGame
    Else
        gameOver = True
        attractPage = 0: attractNext = GameTime + AttractPageMs
        TMDisplayUpdate
        CabAttract True
    End If
End Sub

Sub {{TABLE}}_Exit()
    CabinetExit
    If dmdOn Then FlexDMD.Run = False
End Sub

' ---- credits and start ----
Function HasCredit(): HasCredit = FreePlay Or Credits > 0: End Function
Function CreditText()
    If FreePlay Then CreditText = "FREE PLAY" Else CreditText = "CREDITS " & Credits
End Function

Sub AddCredit()
    If Credits < MaxCredits Then Credits = Credits + 1
    SaveValue SaveKey, "Credits", Credits
    PlaySoundAtLevelStatic "Coin_In_1", 0.5, Drain
    If gameOver Then attractPage = 5: attractNext = GameTime + AttractPageMs
    TMEventNow CreditText()
End Sub

Sub UseCredit()
    If FreePlay Then Exit Sub
    Credits = Credits - 1
    SaveValue SaveKey, "Credits", Credits
End Sub

Sub StartPressed()
    If gameOver Then
        If Not HasCredit() Then attractPage = 5: attractNext = GameTime + AttractPageMs: TMDisplayUpdate: Exit Sub
        UseCredit
        SoundStartButton
        StartGame
    ElseIf BallNumber = 1 And PlayerCount < MaxPlayers And HasCredit() And Not tmTest Then
        UseCredit
        PlayerCount = PlayerCount + 1
        PlayerScore(PlayerCount) = 0
        SoundStartButton
        TMEventNow PlayerCount & " PLAYERS"
        If PlayerCount = 2 Then TMCPUAdded   ' person or CPU? (lib/cpu.cjs)
    End If
End Sub

Sub StartGame()
    Dim i
    gameOver = False: newHighScore = False
    PlayerCount = 1: CurrentPlayer = 1: BallNumber = 1
    For i = 1 To MaxPlayers: PlayerScore(i) = 0: tmMilestoneNext(i) = 0: tmReplays(i) = 0: tmExtra(i) = 0: Next
    tmShootAgain = False: tmEntPlace = 0: TMMsgClear
    tmScore = 0: matchNumber = -1: tmMatchWon = False
    CabAttract False
    CabEvent EvGameStart, DOFPulse
    TMCPUGameStart   ' one player, nobody is the CPU yet (lib/cpu.cjs)
    TMBankNewGame
    TMLiftNewGame   ' nobody has a gem yet (lib/lifts.cjs)
    TMGemNewGame    ' (lib/gems.cjs)
    TMResetBanks
    TMNewBall
    ServeBall
End Sub

' A fresh ball for the player who is up: bonus and multiplier start again, the rules reset their per-ball state.
Sub TMNewBall()
    tmBonus = 0: tmMult = 1
    TMTiltReset
    ballSaveArmed = (BallSaveMs > 0): ballSaveUntil = 0
    TMBankRestore   ' this player's own half-finished target banks (lib/script.cjs)
    TMRulesNewBall
    TMMBNewBall
    TMLiftNewBall   ' raise the lifting ramps, except those whose gem this player has (lib/lifts.cjs)
    TMGemNewBall    ' this player's gems lit, the skill shot armed (lib/gems.cjs)
    TMDisplayUpdate
End Sub

' ---- scoring hooks (from switches.vbs) ----
Sub TMAdvanceBonus(ByVal n): tmBonus = tmBonus + n: End Sub

Sub TMMultUp()
    If tmTilted Then Exit Sub
    If tmMult < MaxMult Then tmMult = tmMult + 1
    TMRulesMultLamps
    TMEvent tmMult & "X BONUS"
End Sub

' The first switch after the plunge starts the ball-save clock.
Sub TMBallSaveStart()
    If ballSaveArmed Then ballSaveArmed = False: ballSaveUntil = GameTime + BallSaveMs: TMRulesShootAgain 2
End Sub

' ---- end of ball (from core Drain_Timer) ----
Sub TMBallEnded()
    Dim b
    If TMMBDrain() Then Exit Sub ' multiball: a drain with balls still in play (lib/lock.cjs)
    If tmTest Then CabBallLost: ServeBall: Exit Sub
    If gameOver Then Exit Sub
    If tmTilted Then ballSaveUntil = 0: tmBonus = 0 ' tilt: no ball save and no bonus
    If ballSaveUntil > 0 And GameTime < ballSaveUntil Then
        ballSaveUntil = 0: ballSaveArmed = False
        TMRulesShootAgain 0
        TMEvent "BALL SAVED"
        CabEvent EvBallSaved, DOFPulse
        ServeBall
        Exit Sub
    End If
    CabBallLost
    TMMsgClear   ' what this ball still had to say is over
    ballSaveUntil = 0: TMRulesShootAgain 0
    b = CLng(tmBonus) * BonusUnit * tmMult
    If b > 0 Then tmScore = tmScore + b: TMEvent "BONUS " & FormatNumber(b, 0, -1, 0, -1) Else TMEvent "BALL LOST"
    TMCheckReplay   ' the bonus itself can reach an award
    PlayerScore(CurrentPlayer) = tmScore
    TMBankSave
    tmShootAgain = CLng(0 & tmExtra(CurrentPlayer)) > 0
    If tmShootAgain Then   ' the same player again, the ball number stays
        tmExtra(CurrentPlayer) = tmExtra(CurrentPlayer) - 1
        TMNewBall
        TMRulesShootAgain 0
        TMBigEvent "SHOOT AGAIN"
        ServeBall
        Exit Sub
    End If
    If CurrentPlayer < PlayerCount Then
        CurrentPlayer = CurrentPlayer + 1
    ElseIf BallNumber < BallsPerGame Then
        CurrentPlayer = 1
        BallNumber = BallNumber + 1
    Else
        TMEndGame
        Exit Sub
    End If
    tmScore = PlayerScore(CurrentPlayer)
    TMNewBall
    If PlayerCount > 1 Then TMBigEvent "PLAYER " & CurrentPlayer & " UP"
    ServeBall
End Sub

Sub TMEndGame()
    gameOver = True: attractPage = 0
    TMHSGameOver   ' puts the scores on the list and asks for initials
    ' no knock: that sound means a credit (user 2026-12-28)
    If newHighScore Then TMBigEvent "NEW HIGH SCORE"
    TMRunMatch
    CabEvent EvGameOver, DOFPulse
    If newHighScore Then CabEvent EvHighScore, DOFPulse
    CabAttract True
    TMRulesGameOver
    If newHighScore And tmEntPlace = 0 Then attractPage = 1   ' the CPU made the list: nothing to enter
    attractNext = GameTime + AttractPageMs
    TMDisplayUpdate
End Sub

' ---- DMD (FlexDMD 128x32 through the cabinet's DmdDevice; the table runs without it if FlexDMD is missing) ----
Sub DmdInit()
    Dim small, big, i
    dmdOn = False
    If PupInit() Then Exit Sub ' the full-picture score screen instead (modules/pup.vbs)
    If Not TMDmdEnabled Then Exit Sub ' layout displays.flexdmd.enabled = false
    On Error Resume Next
    Set FlexDMD = CreateObject("FlexDMD.FlexDMD")
    If Err.Number <> 0 Then Err.Clear: On Error GoTo 0: Exit Sub
    On Error GoTo 0
    If FlexDMD Is Nothing Then Exit Sub
    FlexDMD.GameName = "{{TABLE}}"
    FlexDMD.RenderMode = 2
    FlexDMD.Width = 128: FlexDMD.Height = 32
    FlexDMD.Clear = True
    FlexDMD.Run = True
    Set small = FlexDMD.NewFont("FlexDMD.Resources.udmd-f4by5.fnt", RGB(255, 210, 90), RGB(0, 0, 0), 0)
    Set big = FlexDMD.NewFont("FlexDMD.Resources.udmd-f7by13.fnt", RGB(255, 110, 40), RGB(0, 0, 0), 0)
    Set dmdLabels(0) = FlexDMD.NewLabel("Top", small, " ")
    Set dmdLabels(1) = FlexDMD.NewLabel("Score", big, " ")
    Set dmdLabels(2) = FlexDMD.NewLabel("Event", small, " ")
    Set dmdLabels(3) = FlexDMD.NewLabel("Right", small, " ")
    FlexDMD.LockRenderThread
    For i = 0 To 3: FlexDMD.Stage.AddActor dmdLabels(i): Next
    FlexDMD.UnlockRenderThread
    dmdOn = True
End Sub

Sub DmdShow(ByVal t0, ByVal t1, ByVal t2, ByVal t3)
    Dim texts, i, changed
    texts = Array(t0, t1, t2, t3)
    changed = False
    For i = 0 To 3
        If dmdShown(i) <> texts(i) Then changed = True: dmdShown(i) = texts(i)
    Next
    If Not changed Or Not dmdOn Then Exit Sub
    Dim blinkEvent: blinkEvent = (texts(2) <> "" And Not gameOver)
    FlexDMD.LockRenderThread
    For i = 0 To 3
        If texts(i) = "" Then dmdLabels(i).Text = " " Else dmdLabels(i).Text = texts(i)
    Next
    dmdLabels(0).SetAlignedPosition 1, 0, FlexAlignTopLeft
    dmdLabels(3).SetAlignedPosition 127, 0, FlexAlignTopRight
    dmdLabels(1).SetAlignedPosition 64, 15, FlexAlignCenter
    dmdLabels(2).SetAlignedPosition 64, 28, FlexAlignCenter
    If blinkEvent Then DmdBlink dmdLabels(2)
    FlexDMD.UnlockRenderThread
End Sub

' FlexDMD action: blink an event line three times (ignored if this FlexDMD has no actions)
Sub DmdBlink(lbl)
    Dim af, seq
    On Error Resume Next
    lbl.ClearActions
    Set af = lbl.ActionFactory
    Set seq = af.Sequence()
    seq.Add af.Blink(0.12, 0.08, 3)
    seq.Add af.Show(True)
    lbl.AddAction seq
    On Error GoTo 0
End Sub

Function TMFmt(ByVal n): TMFmt = FormatNumber(n, 0, -1, 0, -1): End Function

' Messages (a community table builder's review 2026-12-29, bugs 5 and 6). TMEvent: a small one; it never covers a big one, and is dropped while one shows.
' TMBigEvent (a gem, multiball, an award): shows at once over a small one, waits its turn behind another big one.
' TMEventNow: answers a key or a coin, so always at once. A tilted ball says nothing more.
Dim tmMsgQ(5), tmMsgN, tmMsgBig: tmMsgN = 0: tmMsgBig = False
Sub TMMsgShow(ByVal text, ByVal big)
    lastAward = text: tmMsgBig = big
    eventUntil = GameTime + EventMs
    TMDisplayUpdate
End Sub
Function TMMsgBusy(): TMMsgBusy = tmMsgN > 0 Or (tmMsgBig And GameTime < eventUntil): End Function
Sub TMMsgClear(): tmMsgN = 0: tmMsgBig = False: End Sub
Sub TMEvent(ByVal text)
    If (tmTilted And Not gameOver) Or TMMsgBusy() Then Exit Sub
    TMMsgShow text, False
End Sub
Sub TMBigEvent(ByVal text)
    If tmTilted And Not gameOver Then Exit Sub
    If Not TMMsgBusy() Then TMMsgShow text, True: Exit Sub
    If tmMsgN <= UBound(tmMsgQ) Then tmMsgQ(tmMsgN) = text: tmMsgN = tmMsgN + 1
End Sub
Sub TMEventNow(ByVal text): TMMsgShow text, False: End Sub
' the message on show is over: the next big one, or none
Sub TMMsgNext()
    Dim i, t
    If tmMsgN = 0 Then eventUntil = 0: tmMsgBig = False: TMDisplayUpdate: Exit Sub
    t = tmMsgQ(0): tmMsgN = tmMsgN - 1
    For i = 0 To tmMsgN - 1: tmMsgQ(i) = tmMsgQ(i + 1): Next
    TMMsgShow t, True
End Sub

Sub TMDisplayUpdate()
    Dim ev, p
    If gameOver Then
        p = attractPage Mod 6
        If tmEntPlace > 0 Then
            DmdShow "PLAYER " & tmHSWho(tmEntPlace), TMEntShow(), "FLIPPERS PICK   START OK", "HIGH SCORE " & tmEntPlace
        ElseIf GameTime < eventUntil Then
            DmdShow "{{TITLE}}", lastAward, "", ""
        ElseIf p = 0 Then
            DmdShow "GAME OVER", TMFmt(PlayerScore(1)), TMIf2(PlayerCount > 1, "P2 " & TMFmt(PlayerScore(2)), ""), TMIf2(matchNumber >= 0, "MATCH " & Right("0" & matchNumber, 2) & TMIf2(tmMatchWon, " CREDIT!", ""), "")
        ElseIf p <= HSPlaces Then
            DmdShow "HIGH SCORE " & p, TMFmt(tmHS(p)), tmHSName(p), ""
        Else
            DmdShow "{{TITLE}}", CreditText(), TMIf2(HasCredit(), "PRESS START", "INSERT COIN"), ""
        End If
    Else
        If GameTime < eventUntil Then ev = lastAward Else ev = tmMult & "X   BONUS " & tmBonus: If TMCPUPicking() Then ev = TMCPUPickText()
        DmdShow TMIf2(TMCPUTurn(), "CPU", "PLAYER " & CurrentPlayer), TMFmt(tmScore), ev, "BALL " & BallNumber
    End If
    PupUpdate
    TMBgSync
End Sub

Function TMIf2(ByVal c, ByVal a, ByVal b)
    If c Then TMIf2 = a Else TMIf2 = b
End Function

' TMGameTimer (100 ms): event line, attract pages, ball save lamp.
Dim tmPickWas: tmPickWas = False
Sub TMGameTimer_Timer()
    If TMCPUPicking() <> tmPickWas Then tmPickWas = Not tmPickWas: TMDisplayUpdate   ' the CPU or person question comes and goes with the waiting ball
    If eventUntil > 0 And GameTime >= eventUntil Then TMMsgNext
    TMEntTick
    If gameOver And tmEntPlace = 0 And GameTime >= attractNext Then attractPage = attractPage + 1: attractNext = GameTime + AttractPageMs: TMDisplayUpdate
    If ballSaveUntil > 0 And GameTime >= ballSaveUntil Then ballSaveUntil = 0: TMRulesShootAgain 0
    TMWireCheck
    TMBgAnimate
End Sub

' Wire-ramp rolling sound: a ball above the playfield (z > 40) rolls on a wireform (Fleep ZRRL removes it below 30).
Dim tmOnWire: tmOnWire = False
Sub TMWireCheck()
    Dim bs, b
    bs = GetBalls
    For Each b In bs
        If b.Z > 40 And Not tmOnWire Then tmOnWire = True: Waddball b, False: RampRollUpdate
        If b.Z < 30 Then tmOnWire = False
    Next
End Sub

' ---- flashers (How to VPX L18 pattern, Exercise 34): FlashAll starts a flash that decays in FlashTimer ----
Dim FlashLevel: FlashLevel = 0
Sub FlashAll()
    Dim f
    If tmTilted And Not gameOver Then Exit Sub
    If FlashLevel = 0 Then Sound_Flash_Relay 1, Drain
    FlashLevel = 1
    For Each f In Flashers: f.State = FlashLevel: Next
    FlashTimer.Enabled = False
    FlashTimer.Enabled = True
End Sub
Sub FlashTimer_Timer()
    Dim f
    FlashLevel = FlashLevel * 0.8
    If FlashLevel < 0.03 Then FlashLevel = 0: FlashTimer.Enabled = False: Sound_Flash_Relay 0, Drain
    For Each f In Flashers: f.State = FlashLevel: Next
End Sub

' ---- F12 options (VPX keeps the values per table) ----
Dim dspTriggered: dspTriggered = False
Sub {{TABLE}}_OptionEvent(ByVal eventId)
    If eventId = 1 And Not dspTriggered Then dspTriggered = True: DisableStaticPreRendering = True
    VolumeDial = {{TABLE}}.Option("Mech Volume", 0, 1, 0.01, 0.8, 1)
    BallRollVolume = {{TABLE}}.Option("Ball Roll Volume", 0, 1, 0.01, 0.5, 1)
    If Not tmTest Then
{{BALLS_LINE}}        FreePlay = ({{TABLE}}.Option("Free Play", 0, 1, 1, 0, 0, Array("Off (credits)", "On")) = 1)
    End If
    If eventId = 3 And dspTriggered Then dspTriggered = False: DisableStaticPreRendering = False
    If Not IsEmpty(gameOver) Then TMDisplayUpdate
End Sub

' ---- ambient ball shadow (VPW Example Table 1.7 ZSHA, as ported in Exercise 44): a soft shadow plane under each ball
' on the playfield, shifted a little away from the centre as a room light would. GetBalls, as the table destroys balls.
Const AmbientBSFactor = 0.9, AmbientMovement = 1
Dim objBallShadow(3)
Sub BSInit()
    Dim i
    For i = 0 To 3
        Set objBallShadow(i) = Eval("BallShadow" & i)
        UpdateMaterial "BallShadow" & i, 1, 0, 0, 0, 0, 0, AmbientBSFactor, RGB(0, 0, 0), 0, 0, False, True, 0, 0, 0, 0
        objBallShadow(i).Z = 3 + i / 1000
        objBallShadow(i).Visible = 0
    Next
End Sub
Sub BSUpdate()
    Dim bs, s
    If IsEmpty(objBallShadow(0)) Then Exit Sub
    bs = GetBalls
    For s = 0 To 3
        If s <= UBound(bs) Then
            If bs(s).Z > 20 And bs(s).Z < 30 Then
                objBallShadow(s).Visible = 1
                objBallShadow(s).X = bs(s).X + (bs(s).X - (tablewidth / 2)) / (50 / AmbientMovement)
                objBallShadow(s).Y = bs(s).Y
            Else
                objBallShadow(s).Visible = 0
            End If
        Else
            objBallShadow(s).Visible = 0
        End If
    Next
End Sub
