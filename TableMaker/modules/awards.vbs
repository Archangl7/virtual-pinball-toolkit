' ---- TableMaker module: awards (tilt, replays, match, backglass) ----
' Replays and match from ex51/ex56/ex60 (RunMatch, CheckReplay, AwardCredit; the match spin animation is left out);
' tilt from a community table builder's VPX table building guide (warnings, then the ball loses flippers, scoring and bonus);
' backglass IDs from the B2S Server EM helpers (PlayerUp 30, BallInPlay 32, Tilt 33, Match 34, GameOver 35) and the
' ex51 backglass (41 shoot again, 45 replay; player 5 shows credits, player 6 the match number).
Dim ReplayLevels: ReplayLevels = {{REPLAYS}}
Dim AwardBall: AwardBall = {{AWARD_BALL}}   ' for each level: True = an extra ball, False = a credit (layout rules.awards)
Dim tmExtra(4), tmShootAgain: tmShootAgain = False   ' extra balls waiting, and whether this ball is one
Dim MatchPercent: MatchPercent = {{MATCH_PERCENT}}
Const TiltWarnings = 2, TiltWindowMs = 2000
Dim tmTilted, tmTiltCount, tmTiltT, tmReplays(4), matchNumber, tmMatchWon, tmBg
tmTilted = False: tmTiltCount = 0: tmTiltT = -10000: matchNumber = -1: tmMatchWon = False
Set tmBg = CreateObject("Scripting.Dictionary")

' A nudge key. Nudges closer together than TiltWindowMs build up: warnings first, then tilt.
Sub TMTiltNudge()
    If gameOver Or tmTilted Then Exit Sub
    If GameTime - tmTiltT > TiltWindowMs Then tmTiltCount = 0
    tmTiltT = GameTime
    tmTiltCount = tmTiltCount + 1
    If tmTiltCount > TiltWarnings Then
        tmTilted = True
        TMFlippersDown
        CabEvent EvFlipperLeft, DOFOff
        CabEvent EvFlipperRight, DOFOff
        TMMsgClear
        TMEventNow "TILT"
    Else
        TMEventNow "WARNING"
    End If
End Sub

' A new ball is never tilted.
Sub TMTiltReset(): tmTilted = False: tmTiltCount = 0: End Sub

Sub AwardCredit(ByVal reason)
    If Credits < MaxCredits Then Credits = Credits + 1
    SaveValue SaveKey, "Credits", Credits
    KnockerSolenoid
    CabEvent EvAward, DOFPulse
    TMBigEvent reason
End Sub

' the computer never wins credits (user 2026-12-28)
Function TMIsCPU(ByVal p): TMIsCPU = CBool(tmCPUP(p)) Or CBool(tmCPUForce): End Function

' From TMSwitch and the end-of-ball bonus: the player passed the next award level (perhaps more than one at once).
Sub TMCheckReplay()
    Dim p, k: p = TMPlayerIdx()
    If gameOver Then Exit Sub
    Do
        k = CLng(0 & tmReplays(p))   ' each player's own levels
        If k > UBound(ReplayLevels) Then Exit Do
        If tmScore < ReplayLevels(k) Then Exit Do
        tmReplays(p) = k + 1
        If AwardBall(k) Then
            tmExtra(p) = CLng(0 & tmExtra(p)) + 1
            TMRulesShootAgain 1
            CabEvent EvExtraBall, DOFPulse
            TMBigEvent "EXTRA BALL"
        ElseIf Not TMIsCPU(p) Then
            AwardCredit "REPLAY"
        End If
    Loop
End Sub
' has this player passed a level that pays a credit? (the backglass REPLAY light)
Function TMWonCredit(ByVal p)
    Dim k: TMWonCredit = False
    If TMIsCPU(p) Then Exit Function
    For k = 0 To CLng(0 & tmReplays(p)) - 1
        If Not AwardBall(k) Then TMWonCredit = True
    Next
End Function

' At game over: a match number 00-90; a player whose score ends in the same tens wins a credit. MatchPercent is the
' chance the draw is made a matching one (ex51).
Sub TMRunMatch()
    Dim i, tries, hit
    matchNumber = -1: tmMatchWon = False
    If MatchPercent <= 0 Then Exit Sub
    If Rnd * 100 < MatchPercent Then
        i = 1 + Int(Rnd * PlayerCount): If TMIsCPU(i) Then i = 1
        matchNumber = ((PlayerScore(i) Mod 100) \ 10) * 10
    Else
        For tries = 1 To 30
            matchNumber = Int(Rnd * 10) * 10: hit = False
            For i = 1 To PlayerCount
                If ((PlayerScore(i) Mod 100) \ 10) * 10 = matchNumber Then hit = True
            Next
            If Not hit Then Exit For
        Next
    End If
    For i = 1 To PlayerCount
        ' the display says CREDIT only on a win: the match number alone shows every game (user 2026-12-21)
        If ((PlayerScore(i) Mod 100) \ 10) * 10 = matchNumber And Not TMIsCPU(i) Then tmMatchWon = True: AwardCredit "MATCH " & Right("0" & matchNumber, 2) & " CREDIT!"
    Next
End Sub

' Backglass: sends only what changed. Called from TMDisplayUpdate.
Sub TMBgSet(ByVal id, ByVal v)
    If tmBg.Exists(id) Then
        If tmBg(id) = v Then Exit Sub
    End If
    tmBg(id) = v
    If B2SOn Then Controller.B2SSetData id, v
End Sub
Sub TMBgScore(ByVal p, ByVal v)
    If tmBg.Exists("s" & p) Then
        If tmBg("s" & p) = v Then Exit Sub
    End If
    tmBg("s" & p) = v
    If B2SOn Then Controller.B2SSetScorePlayer p, v
End Sub
Function TMBgValue(ByVal id)
    If tmBg.Exists(id) Then TMBgValue = tmBg(id) Else TMBgValue = -1
End Function
Sub TMBgSync()
    Dim i
    TMBgSet 30, TMIf2(gameOver, 0, CurrentPlayer)
    TMBgSet 32, TMIf2(gameOver, 0, BallNumber)
    TMBgSet 33, TMIf2(tmTilted, 1, 0)
    TMBgSet 35, TMIf2(gameOver, 1, 0)
    TMBgSet 34, TMIf2(gameOver And matchNumber >= 0, 1, 0)
    TMBgSet 45, TMIf2(TMWonCredit(TMPlayerIdx()) And Not gameOver, 1, 0)
    ' a player of the last game who isn't in this one goes back to 0 (a community table builder's review 2026-12-29, bug 3)
    For i = 1 To MaxPlayers
        If i > PlayerCount And Not tmBg.Exists("s" & i) Then Exit For
        If i > PlayerCount Then
            TMBgScore i, 0
        ElseIf i = CurrentPlayer And Not gameOver Then
            TMBgScore i, tmScore
        Else
            TMBgScore i, PlayerScore(i)
        End If
    Next
    TMBgScore 5, Credits
    TMBgScore 6, TMIf2(matchNumber >= 0, matchNumber, 0)
    TMBgGems
End Sub
