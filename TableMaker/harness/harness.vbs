
' ==== TableMaker test harness (test copies only; appended to the table script by make-test) ====
' Works with .agents/skills/vpx-development/scripts/run-regression-watchdog.ps1: it logs "Ready for keys", waits for
' the driver's real key presses ("Keys held"), then runs the generated plan (TMPlanInit) and logs "Finished".
' Built-in phases: serve, keys, release, launch (plunger to playfield), launch drain. Plan steps:
'   Array("flip", flipperName, x, y)                     ball placed on the bat, then flipped: must rise 300+ units
'   Array("hit", switchName, x, y, vx, vy, ms)          ball shot; the switch must fire within ms
'   Array("path", label, x, y, vx, vy, ms, switchName)  table-specific shot from the layout's tests block
'   Array("sweep", count)                                free shots from tmSweep(): every ball must drain, in bounds
' Every step ends by sending the ball to the drain and waiting for the next serve.
Dim tmPhase, tmSub, tmT0, tmD0, tmS0, tmH0, tmMinY, tmStartY, tmLeftLane, tmStep, tmPlan, tmSweep, tmSweepI
Dim tmRelX, tmRelY, tmLaneX, tmDrainX, tmDrainY, tmDrainR, tmWidth, tmHeight, tmOutOfBounds, tmOOB, tmSweepFails
Dim tmPMax, tmPLast, tmPT, tmCabI, tmCabOff
Dim tmTableName, tmFlips, tmRestT, tmFlipK, tmFlipT, tmFlipNote ' sweep: a ball at rest on a flipper is flipped, as a player would
Dim tmRideAt, tmRideHop, tmRideLand
Dim tmWFName, tmWFCps, tmWFI, tmWFFull, tmMaxV, tmRideI, tmRideStopT
Dim tmMaxZAt, tmStopT, tmStopNoted, tmMaxZ, tmSlowT, tmNoted, tmSweepHits, tmSweepLane, tmLaunchI, tmLaunchLane, tmLaunchNoChance, tmLaunchN, tmChance, tmFirstLow, tmLowY

Sub QA(ByVal message)
    Dim fs, f
    Set fs = CreateObject("Scripting.FileSystemObject")
    Set f = fs.OpenTextFile(TM_TRACE, 8, True)
    f.WriteLine message
    f.Close
End Sub

Sub Check(ByVal condition, ByVal description)
    If condition Then QA "PASS " & description Else QA "FAIL " & description
End Sub

Function TMBallCount()
    TMBallCount = UBound(TMLiveBalls()) + 1 ' balls in play (the trough keeps its balls)
End Function

Function TMBall()
    Dim b
    Set TMBall = Nothing
    For Each b In TMLiveBalls()
        Set TMBall = b
    Next
End Function

Sub TMShoot(ByVal x, ByVal y, ByVal vx, ByVal vy)
    Dim b
    Set b = TMBall()
    If b Is Nothing Then Exit Sub
    ' moved off a flipper, its trigger's UnHit never comes: VPW's flipper script keeps the ball and stops with "Runtime error" in RemoveBall once
    ' the ball is destroyed (reproduced by STALE_PROBE, 2026-12-23). A still ball given to PolarityCorrect is simply let go.
    b.VelX = 0: b.VelY = 0
    LF.PolarityCorrect b: RF.PolarityCorrect b
    b.X = x: b.Y = y: b.Z = b.Radius
    b.VelX = vx: b.VelY = vy: b.VelZ = 0
End Sub

' Game-flow check, one stage at a time; each stage waits for the drain or the served ball it needs.
Dim tmGSCred, tmMatchHit, tmMI
Dim tmGS, tmGS0, tmGT, tmGSDrops, tmNudges, tmStuckAt
Sub TMGameFlowDrain(ByVal nextStage)
    tmD0 = tmDrains: tmGT = GameTime: TMSendToDrain: tmGS = nextStage
End Sub
Function TMServedAfterDrain()
    TMServedAfterDrain = tmDrains > tmD0 And TMBallAtRelease()
    If GameTime - tmGT > 9000 Then TMServedAfterDrain = True
End Function
Dim tmAwI
Sub TMGameFlowTick()
    Select Case tmGS
        Case 0
            TMEndGame
            TMGameFlowDrain 1
        Case 1
            If tmDrains = tmD0 Or GameTime - tmGT < 1500 Then Exit Sub
            Check gameOver And TMBallCount() = 0, "game over: a drained ball is not replaced | balls " & TMBallCount()
            Credits = 0: FreePlay = False
            StartPressed
            Check gameOver And TMBallCount() = 0, "Start with no credit does nothing"
            AddCredit
            Check Credits = 1, "a coin adds a credit | credits " & Credits
            tmGS0 = tmServes
            StartPressed
            Check Not gameOver And Credits = 0 And BallNumber = 1 And tmServes = tmGS0 + 1 And tmScore = 0, "coin + Start: a game starts on ball 1 with score 0 and serves a ball | credits " & Credits & ", ball " & BallNumber
            tmGT = GameTime: tmGS = 2
        Case 2
            If Not TMBallAtRelease() And GameTime - tmGT < 8000 Then Exit Sub
            tmGS0 = tmScore: tmBonus = 4: tmMult = 2: ballSaveArmed = False: ballSaveUntil = 0
            TMGameFlowDrain 3
        Case 3
            If Not TMServedAfterDrain() Then Exit Sub
            Check BallNumber = 2 And tmScore = tmGS0 + 8 * BonusUnit, "end of ball: bonus x multiplier is paid and ball 2 is served | ball " & BallNumber & ", score " & tmGS0 & " -> " & tmScore
            ballSaveArmed = False: ballSaveUntil = GameTime + 8000
            TMGameFlowDrain 4
        Case 4
            If Not TMServedAfterDrain() Then Exit Sub
            Check BallNumber = 2, "ball save: a drain while the save runs gives the ball back | ball " & BallNumber
            Check TMBgValue(32) = 2 And TMBgValue(30) = 1 And TMBgValue(35) = 0, "backglass: player 1 up, ball 2 in play, game over off | ball lamp " & TMBgValue(32)
            TMTiltNudge: TMTiltNudge
            Check Not tmTilted, "two quick nudges are warnings, not a tilt"
            TMTiltNudge
            tmGS0 = tmScore: TMSwitch "TiltTest", 1000
            Check tmTilted And Not TMFlippersLive() And tmScore = tmGS0 And TMBgValue(33) = 1, "a third quick nudge tilts: flippers dead, switches score nothing, backglass TILT lit"
            tmBonus = 4: ballSaveUntil = GameTime + 8000
            TMGameFlowDrain 5
        Case 5
            If Not TMServedAfterDrain() Then Exit Sub
            Check BallNumber = 3 And tmScore = tmGS0 And Not tmTilted And TMFlippersLive(), "a tilted ball pays no bonus, gets no ball save, and the next ball is live | ball " & BallNumber & ", score " & tmGS0 & " -> " & tmScore
            tmAwI = 0: Do While AwardBall(tmAwI): tmAwI = tmAwI + 1: Loop   ' the first level that pays a credit
            tmGS0 = Credits: tmScore = ReplayLevels(tmAwI) - 1: tmReplays(TMPlayerIdx()) = tmAwI: TMSwitch "ReplayTest", 1: ballSaveArmed = False: ballSaveUntil = 0 ' the switch started the save clock
            Check Credits = tmGS0 + 1 And tmReplays(TMPlayerIdx()) = tmAwI + 1 And TMBgValue(45) = 1, "passing the first credit level awards a credit and lights REPLAY | credits " & tmGS0 & " -> " & Credits
            tmScore = HighScore + 1: tmGS0 = tmScore
            TMDropOnePerBank: tmGSDrops = TMDroppedCount()
            tmGSCred = Credits
            TMGameFlowDrain 6
        Case 6
            If tmDrains = tmD0 Or GameTime - tmGT < 1500 Then Exit Sub
            Check gameOver And TMBallCount() = 0 And HighScore >= tmGS0 And newHighScore, "after the last ball the game ends and the new high score is kept | high score " & HighScore
            tmMatchHit = False
            For tmMI = 1 To PlayerCount
                If ((PlayerScore(tmMI) Mod 100) \ 10) * 10 = matchNumber Then tmMatchHit = True
            Next
            If tmMatchHit And tmGSCred < MaxCredits Then
                Check Credits = tmGSCred + 1, "a matching score wins a credit | match " & matchNumber & ", score " & PlayerScore(1) & ", credits " & tmGSCred & " -> " & Credits
            Else
                Check Credits = tmGSCred, "a score that doesn't match wins no credit | match " & matchNumber & ", score " & PlayerScore(1) & ", credits " & tmGSCred & " -> " & Credits
            End If
            Check matchNumber >= 0 And matchNumber <= 90 And matchNumber Mod 10 = 0 And TMBgValue(34) = 1 And TMBgValue(35) = 1, "game over draws a match number and the backglass shows MATCH and GAME OVER | match " & matchNumber
            tmGS = 7: tmGT = GameTime
        Case 7
            If GameTime - tmGT < 3000 Then Exit Sub
            If tmGSDrops > 0 Then Check TMDroppedCount() = 0, "game over raises the drop targets | " & tmGSDrops & " down before, " & TMDroppedCount() & " down after"
            tmTest = True: StartGame
            TMNextStep
    End Select
End Sub

Dim tmPlEnd, tmPlP, tmPlB, tmPlN, tmPlBad, tmPlOpen, tmPlFlips, tmPlWas, tmPlUp, tmPlPull, tmPlRest, tmPlGone, tmPlHand, tmPlHeld, tmPlTurnT, tmPlWant
Sub TMPlKey(ByVal what, ByVal key): Execute tmTableName & "_" & what & " " & key: End Sub
Sub TMSendToDrain()
    TMShoot tmDrainX, tmDrainY - tmDrainR - 30, 0, 6
End Sub

Function TMBallAtRelease()
    Dim b
    TMBallAtRelease = False
    If TMBallCount() <> 1 Then Exit Function
    Set b = TMBall()
    TMBallAtRelease = Abs(b.X - tmRelX) < 30 And b.Y > tmRelY - 30 And Abs(b.VelY) < 0.5 And Abs(b.VelX) < 0.5
End Function

Function TMFlippersAt(ByVal atEnd)
    Dim f
    TMFlippersAt = True
    For Each f In tmFlippers
        If atEnd Then
            If Abs(f.CurrentAngle - f.EndAngle) >= 0.1 Then TMFlippersAt = False
        Else
            If Abs(f.CurrentAngle - f.StartAngle) >= 0.1 Then TMFlippersAt = False
        End If
    Next
End Function

' Bounds: a ball must stay on the table, and only sink below the playfield into the drain hole.
Sub TMBoundsCheck()
    Dim b
    For Each b In GetBalls
        If b.X < 0 Or b.X > tmWidth Or b.Y < 0 Or b.Y > tmHeight Or (b.Z < -5 And Sqr((b.X - tmDrainX) ^ 2 + (b.Y - tmDrainY) ^ 2) > tmDrainR + 20) Then
            If Not tmOutOfBounds Then QA "OUT OF BOUNDS (" & Round(b.X) & "," & Round(b.Y) & "," & Round(b.Z) & ") step " & tmStep
            tmOutOfBounds = True
        End If
    Next
End Sub

Sub TMTestStart()
    tmTest = True ' game module: a game starts by itself, balls never run out, saves go under <table>Test
    tmPhase = "serve": tmSub = "": tmStep = 0: tmOutOfBounds = False
    TMPlanInit
    TMTimer.Interval = 20
    TMTimer.Enabled = True
End Sub

Sub TMTimer_Timer()
    Dim b
    TMBoundsCheck
    Select Case tmPhase
        Case "serve"
            If GameTime < 1000 Or Not TMBallAtRelease() Then Exit Sub
            Check tmServes = 1 And TMBallCount() = 1, "one ball is served to the shooter lane at (" & tmRelX & "," & tmRelY & ")"
            Check TMFlippersAt(False), "flippers start at rest"
            QA "Ready for keys"
            tmPhase = "keys"
        Case "keys"
            If Not leftDown Or Not rightDown Or Not plungerDown Then Exit Sub
            If Not TMFlippersAt(True) Then Exit Sub
            Check True, "the flipper keys raise every flipper; the plunger key pulls the plunger"
            QA "Keys held"
            tmPhase = "release"
        Case "release"
            If leftDown Or rightDown Or plungerDown Then Exit Sub
            If Not TMFlippersAt(False) Then Exit Sub
            Check True, "releasing the keys returns every flipper to rest"
            tmT0 = GameTime: tmD0 = tmDrains: tmLeftLane = False
            tmPhase = "launch"
        Case "launch"
            Set b = TMBall()
            If Not b Is Nothing Then tmLeftLane = tmLeftLane Or (b.X < tmLaneX)
            If Not tmLeftLane And GameTime - tmT0 < 5000 Then Exit Sub
            Check tmLeftLane, "the plunger launches the ball out of the shooter lane onto the playfield | " & (GameTime - tmT0) & " ms"
            tmT0 = GameTime: tmS0 = tmServes: tmNoted = False: tmSlowT = 0
            tmPhase = "launchdrain"
        Case "launchdrain"
            If (tmDrains = tmD0 Or tmServes = tmS0 Or Not TMBallAtRelease()) And GameTime - tmT0 < 12000 Then Exit Sub
            ' A ball still rolling at 12 s (bumpers can keep one busy) gets up to 24 s; only a ball that stays slow for 1.5 s
            ' counts as trapped (a ball rolling up an inlane is momentarily near 0 at the top of its roll).
            If TMBallSpeed() > 0.5 Then tmSlowT = 0 Else If tmSlowT = 0 Then tmSlowT = GameTime
            If tmDrains = tmD0 And GameTime - tmT0 < 24000 And (tmSlowT = 0 Or GameTime - tmSlowT < 1500) Then
                If Not tmNoted Then QA "NOTE the launched ball is still in play after 12 s at " & TMWhere() & "; waiting up to 24 s": tmNoted = True
                Exit Sub
            End If
            Check tmDrains = tmD0 + 1 And tmServes = tmS0 + 1 And TMBallAtRelease(), "the launched ball finds the drain on its own and a new ball is served | " & (GameTime - tmT0) & " ms" & TMIf(tmDrains = tmD0, " | trapped at " & TMWhere(), "")
            If tmDrains = tmD0 Then TMSendToDrain
            tmPhase = "plan": tmSub = "ready": tmStep = 0
        Case "plan"
            TMPlanTick
    End Select
End Sub

Sub TMPlanTick()
    Dim s, b, f, dir
    If tmStep > UBound(tmPlan) Then
        Check Not tmOutOfBounds, "no ball left the table or fell through the playfield during the test"
        QA "Finished"
        TMTimer.Enabled = False
        Exit Sub
    End If
    s = tmPlan(tmStep)
    Select Case tmSub
        Case "ready" ' wait for the next served ball, resting at the release
            If Not TMBallAtRelease() Then
                If TMBallCount() = 1 And GameTime - tmT0 > 8000 Then TMSendToDrain: tmT0 = GameTime
                Exit Sub
            End If
            tmSub = "act"
        Case "act"
            tmT0 = GameTime: tmD0 = tmDrains
            Select Case s(0)
                Case "flip"
                    TMShoot s(2), s(3), 0, 0
                    tmSub = "settle"
                Case "hit", "path"
                    tmH0 = TMHitCount(s(1))
                    If s(0) = "path" Then tmH0 = TMHitCount(s(7))
                    tmPathMinY = 99999: tmPathTop = ""
                    TMShoot s(2), s(3), s(4), s(5)
                    tmSub = "watch"
                Case "launch" ' Array("launch", pullMs, repeats): hold the plunger pullMs, fire, follow the ball
                    tmLaunchI = 0: tmLaunchLane = 0: tmLaunchNoChance = 0: tmLaunchN = 0: tmWFFull = 0
                    tmSub = "launchnext"
                Case "shot" ' Array("shot", flipper, x, y, flipAtMs, "Sw1 Sw2 ...", vx, vy): a real flipper shot; reports what it reaches
                    TMShoot s(2), s(3), s(6), s(7)
                    tmSub = "shotsettle"
                    Exit Sub
                Case "roll" ' Array("roll", flipper, x, y, along, "Sw1 Sw2 ...", vx, vy): the computer player (lib/cpu.cjs) flips the ball when it has rolled this far along the bat
                    TMShoot s(2), s(3), s(6), s(7)
                    Set b = TMBall()   ' a reused ball still spins from its last shot
                    If Not b Is Nothing Then b.AngMomX = 0: b.AngMomY = 0: b.AngMomZ = 0
                    tmCPUFired = 0: tmCPUTrain = s(4): tmCPUForce = True
                    tmSub = "aimcatch"
                    Exit Sub
                Case "fly" ' Array("fly", bat, x, y, vx, vy, delay): a falling ball near bat 0/1 is flipped at after delay ms (-1: left to bounce), then the computer plays on
                    TMShoot s(2), s(3), s(4), s(5)
                    Set b = TMBall()
                    If Not b Is Nothing Then b.AngMomX = 0: b.AngMomY = 0: b.AngMomZ = 0
                    tmCPUTrain = -999: tmCPUForce = True: tmCPUDiary = "": tmCPUHold = GameTime + 400
                    If s(6) >= 0 Then tmCPUFlipAt(s(1)) = GameTime + s(6)
                    tmD0 = tmDrains: tmT0 = GameTime: tmSub = "flywatch"
                    Exit Sub
                Case "yank" ' Array("yank", x, y, vx, vy, ms): shoot a ball and move it to the drain after ms (does a script still hold it?)
                    TMShoot s(1), s(2), s(3), s(4)
                    tmSub = "yankwait"
                    Exit Sub
                Case "call" ' Array("call", "statement"): set table state before a path (e.g. reset the cave, start a mode)
                    Execute s(1)
                    TMNextStep
                    Exit Sub
                Case "drop" ' Array("drop", dropTarget): knock a drop target down (a barrier in front of a shot)
                    Eval(s(1)).IsDropped = True
                    TMNextStep
                    Exit Sub
                Case "raise" ' Array("raise", dropTarget): put a drop target back up before shooting at it
                    Eval(s(1)).IsDropped = False
                    TMNextStep
                    Exit Sub
                Case "mb" ' Array("mb", balls, ms): start multiball, expect that many balls in play, then its end
                    tmMBMax = 0: TMStartMultiball s(1)
                    tmSub = "mbwatch"
                    Exit Sub
                Case "games" ' Array("games", n, balls): the computer player (lib/cpu.cjs) plays n whole games by the table's own rules (credit, Start, ball save, bonus, game over)
                    tmTest = False: tmGamesI = 0: TMEndGame: tmD0 = tmDrains: TMSendToDrain
                    tmPT = GameTime: tmSub = "gamesnext"
                    Exit Sub
                Case "players" ' Array("players", n, balls): a game of n players, player 2 the CPU picked with the left flipper, the others played by simulated people through the real key subs
                    tmTest = False: TMEndGame: tmD0 = tmDrains: TMSendToDrain
                    tmPT = GameTime: tmSub = "playersnext"
                    Exit Sub
                Case "count" ' Array("count", switch, n): the switch (e.g. a drop-bank bonus) has fired at least n times
                    Check TMHitCount(s(1)) >= s(2), s(1) & " completes (bank bonus scored) | fired " & TMHitCount(s(1)) & " times"
                    TMNextStep
                    Exit Sub
                Case "gate" ' Array("gate", name, x, y, vx, vy, open, pivotX, pivotY, ms, inlaneSide, outlaneRollover)
                    If s(11) <> "" Then tmH0 = TMHitCount(s(11))
                    If s(6) = 1 Then TMSwitch "TMGateTest", 1000000 Else TMOnServe
                    tmSub = "gatewait"
                Case "ride" ' place the ball at the wireform's entrance, rolling along it at s(7)
                    Set b = TMBall()
                    If Not b Is Nothing Then b.X = s(2): b.Y = s(3): b.Z = s(4) + b.Radius + 1: b.VelX = s(5): b.VelY = s(6): b.VelZ = 0
                    tmRideAt = "": tmRideHop = 0: tmRideLand = 0
                    tmRideI = 0: tmRideStopT = 0: tmMaxZ = 0: tmMaxZAt = ""
                    If s(11) <> "" Then tmH0 = TMHitCount(s(11))
                    tmSub = "ridewatch"
                Case "cabinet" ' Array("cabinet", codes): B2S must run; each code is sent 3 s apart (see testplan.cjs)
                    Check B2SOn, "B2S Server is running (controller.vbs, B2SOn) | Controller is " & TypeName(Controller) & " | cGameName " & cGameName
                    CabAttract False
                    tmCabI = 0: tmT0 = GameTime: tmSub = "cabfire"
                Case "cabquick" ' layout runs (test-table.ps1 -NoCabinet): B2S and FlexDMD checked, no event walk
                    Check B2SOn, "B2S Server is running (controller.vbs, B2SOn) | Controller is " & TypeName(Controller) & " | cGameName " & cGameName
                    Check (Not TMDmdEnabled) Or dmdOn, "FlexDMD runs (mode " & TMDmdMode & ", FullDMD panel " & TMFullDmdOn & ") | dmdOn " & dmdOn
                    QA "CABSKIPPED cabinet event walk left out (-NoCabinet)"
                    tmStep = tmStep + 1: tmSub = "act"
                Case "game" ' the game module: credits, start, end-of-ball bonus, ball save, game over (runs last)
                    tmTest = False: tmGS = 0: tmSub = "gamewatch"
                Case "sweep"
                    tmSweepI = 0: tmSweepFails = 0: tmSweepLane = 0: tmSweepHits = ""
                    tmSub = "sweepnext"
            End Select
        Case "cabfire" ' 3 s an event: a held event goes off after 1.5 s; fades end before the next
            If tmCabOff > 0 And GameTime - tmT0 >= 1500 Then CabEvent tmCabOff, DOFOff: tmCabOff = 0
            If GameTime - tmT0 < 3000 Then Exit Sub
            s = tmPlan(tmStep)
            If tmCabI > UBound(s(1)) Then
                If tmCabOff > 0 Then CabEvent tmCabOff, DOFOff: tmCabOff = 0
                QA "CABDONE " & tmCabSent & " events sent"
                Check (Not TMBgOn) Or (tmBgFlashes > 0 And tmBgShows > 0 And TMBgValue(BgChaseFirst) >= 0 And TMBgValue(BgTitle) >= 0 And TMBgValue(BgMedallion) >= 0), "backglass light show: cabinet events flash their feature lamps, big events burst the medallion, the chase bulbs and title are driven | " & tmBgFlashes & " flashes, " & tmBgShows & " bursts"
                Check (Not TMDmdEnabled) Or dmdOn, "FlexDMD runs (mode " & TMDmdMode & ", FullDMD panel " & TMFullDmdOn & ") | dmdOn " & dmdOn
                tmStep = tmStep + 1: tmSub = "act"
                Exit Sub
            End If
            If tmCabOff > 0 Then CabEvent tmCabOff, DOFOff: tmCabOff = 0
            QA "CABEVENT " & s(1)(tmCabI) & " " & FormatNumber(Timer, 3, -1, 0, 0)
            If s(1)(tmCabI) >= 400 Then
                DOF s(1)(tmCabI), DOFPulse
            ElseIf s(1)(tmCabI) = EvFlipperLeft Or s(1)(tmCabI) = EvFlipperRight Or s(1)(tmCabI) = EvAttract Then
                CabEvent s(1)(tmCabI), DOFOn: tmCabOff = s(1)(tmCabI)
            Else
                CabEvent s(1)(tmCabI), DOFPulse
            End If
            tmCabI = tmCabI + 1: tmT0 = GameTime
        Case "gamewatch"
            TMGameFlowTick
        Case "settle" ' flip: let the ball land on the bat, then flip
            If GameTime - tmT0 < 300 Then Exit Sub
            Set b = TMBall(): Set f = Eval(s(1))
            tmStartY = b.Y: tmMinY = b.Y
            TMFlip f, True
            tmT0 = GameTime
            tmSub = "flipping"
        Case "flipping"
            Set b = TMBall(): Set f = Eval(s(1))
            If Not b Is Nothing Then tmMinY = TMIf(b.Y < tmMinY, b.Y, tmMinY)
            If GameTime - tmT0 > 200 Then TMFlip f, False
            If GameTime - tmT0 < 1000 Then Exit Sub
            Check tmStartY - tmMinY >= 300, s(1) & " flips a ball resting on it up the playfield | rose " & Round(tmStartY - tmMinY)
            TMNextStep
        Case "watch"
            ' the furthest up the table the ball got (where a ramp shot stalled), reported with the result
            Set b = TMBall()
            If Not b Is Nothing Then
                If b.Y < tmPathMinY Then tmPathMinY = b.Y: tmPathTop = " | highest (" & Round(b.X) & "," & Round(b.Y) & "," & Round(b.Z) & ")"
                ' trail (a "call" step sets tmTrailOn = True first): where the ball was every 60 ms, logged as a TRAIL line at the end
                If tmTrailOn And GameTime - tmTrailT >= 60 Then tmTrailT = GameTime: tmTrail = tmTrail & Round(b.X) & "," & Round(b.Y) & " "
            End If
            If s(0) = "path" And tmTrailOn Then   ' nested: VBScript's And does not short-circuit, and a "hit" step has no s(7)
                If Not (TMHitCount(s(7)) = tmH0 And GameTime - tmT0 < s(6)) Then QA "TRAIL " & s(1) & ": " & tmTrail: tmTrail = "": tmTrailOn = False
            End If
            If s(0) = "hit" Then
                If TMHitCount(s(1)) = tmH0 And GameTime - tmT0 < s(6) Then Exit Sub
                Check TMHitCount(s(1)) > tmH0, s(1) & " fires when the ball is shot at it | " & (GameTime - tmT0) & " ms" & TMBallWhere()
            Else
                If TMHitCount(s(7)) = tmH0 And GameTime - tmT0 < s(6) Then Exit Sub
                Check TMHitCount(s(7)) > tmH0, "path: " & s(1) & " reaches " & s(7) & " | " & (GameTime - tmT0) & " ms" & TMBallWhere() & tmPathTop
            End If
            TMNextStep
        Case "shotsettle"
            If GameTime - tmT0 < s(4) Then Exit Sub
            Set b = TMBall()
            tmShotFrom = "": If Not b Is Nothing Then tmShotFrom = "(" & Round(b.X) & "," & Round(b.Y) & ") v(" & Round(b.VelX, 1) & "," & Round(b.VelY, 1) & ")"   ' speed too: the computer player's shot book matches both
            Set tmShotCounts = CreateObject("Scripting.Dictionary")
            For Each nm In Split(s(5), " ")
                tmShotCounts(nm) = TMHitCount(nm)
            Next
            TMFlip Eval(s(1)), True
            tmShotMinY = 99999: tmShotMinX = 0: tmShotMaxZ = 0
            ' line of fire: x where the ball first crosses each of these heights on its way up, and its heading when it leaves the bat
            tmShotLines = Array(1400, 1200, 1000, 800, 600, 400): tmShotCross = Array("-", "-", "-", "-", "-", "-"): tmShotOut = ""
            tmT0 = GameTime: tmSub = "shotwatch"
        Case "yankwait"
            If GameTime - tmT0 < s(5) Then Exit Sub
            QA "YANK from " & TMWhere(): TMSendToDrain
            TMNextStep
        Case "aimcatch"
            If tmCPUFired = 0 Then
                If GameTime - tmT0 > 4000 Or tmDrains > tmD0 Then QA "AIM " & s(1) & " at " & s(4) & ": never rolled there " & TMWhere(): tmCPUForce = False: tmCPUTrain = -999: TMNextStep
                Exit Sub
            End If
            tmCPUTrain = 30000   ' no second flip while this shot is watched
            Set tmShotCounts = CreateObject("Scripting.Dictionary")
            For Each nm In Split(s(5), " ")
                tmShotCounts(nm) = TMHitCount(nm)
            Next
            tmShotMinY = 99999: tmShotMinX = 0: tmShotOut = "": tmShotHit = ""
            tmT0 = GameTime: tmSub = "aimwatch"
        Case "flywatch" ' under control (rolling on a bat), lost, or still in the air after 4 s
            Set b = TMBall(): nm = ""
            If b Is Nothing Then
                nm = "lost"
            ElseIf b.Y > 1850 And b.X < 800 Then
                nm = "lost"
            ElseIf GameTime - tmT0 > 150 Then
                If TMCPURolling(0, b) Or TMCPURolling(1, b) Then nm = "control"
                If nm = "" And GameTime - tmT0 > 4000 Then nm = "air"
            End If
            If nm = "" Then Exit Sub
            QA "FLY " & s(1) & " " & s(2) & " " & s(3) & " " & s(4) & " " & s(5) & " delay " & s(6) & " -> " & nm & " " & (GameTime - tmT0)
            tmCPUForce = False: tmCPUHold = 0
            If Not b Is Nothing Then If b.Y < 1850 And b.Z < 40 Then TMShoot tmRelX, tmRelY, 0, 0
            TMNextStep
        Case "aimwatch"
            Set b = TMBall()
            If Not b Is Nothing Then
                If b.Y < tmShotMinY Then tmShotMinY = b.Y: tmShotMinX = b.X
                If tmShotOut = "" And b.Y < Eval(s(1)).Y - 160 And b.VelY < 0 Then tmShotOut = " | out at (" & Round(b.X) & "," & Round(b.Y) & ") heading " & Round(Atn(b.VelX / -b.VelY) * 57.2958) & " speed " & Round(Sqr(b.VelX ^ 2 + b.VelY ^ 2))
            End If
            ' on the way up only: 2.2 s (a ramp's top switch is reached in about 1.5), or until the ball is back below y 1300 (what it reaches by luck later isn't the shot)
            ' then up to 4 s in all, to see where the ball comes back down: "back (x,y) v vx,vy" (tools/aimbook.cjs works out which shots lose the ball)
            tmShotBack = False
            If Not b Is Nothing Then tmShotBack = (tmShotMinY <= 1250 And b.Y >= 1300 And b.VelY >= 0 And b.Z < 40)
            If GameTime - tmT0 < 2200 And Not tmShotBack Then Exit Sub
            If tmShotHit = "" Then
                For Each nm In Split(s(5), " ")
                    If TMHitCount(nm) > tmShotCounts(nm) Then tmShotHit = tmShotHit & nm & " "
                Next
                If tmShotHit = "" Then tmShotHit = "nothing listed"
            End If
            If Not tmShotBack And GameTime - tmT0 < 4000 And tmDrains = tmD0 Then Exit Sub
            nm = " | back unknown"
            If tmShotBack Then nm = " | back (" & Round(b.X) & "," & Round(b.Y) & ") v " & Round(b.VelX, 1) & "," & Round(b.VelY, 1)
            QA "AIM " & s(1) & " at " & tmCPUFiredFrom & " -> " & Trim(tmShotHit) & " | highest (" & Round(tmShotMinX) & "," & Round(tmShotMinY) & ")" & tmShotOut & nm
            tmCPUForce = False: tmCPUTrain = -999
            ' practice only: a ball in the open goes straight back to the plunger, so no waiting for a drain and a serve. Never from near a
            ' flipper or off a ramp: skipping the flipper trigger's UnHit leaves VPW's FlipperPolarity holding a ball that is destroyed later
            ' (Runtime error in RemoveBall, run 20261223-175718)
            If Not b Is Nothing Then
                If b.Y < 1420 And b.Y > 850 And b.Z < 40 Then TMShoot tmRelX, tmRelY, 0, 0
            End If
            TMNextStep
        Case "shotwatch"
            If GameTime - tmT0 > 250 Then TMFlip Eval(s(1)), False
            Set b = TMBall()
            If Not b Is Nothing Then
                If b.Y < tmShotMinY Then tmShotMinY = b.Y: tmShotMinX = b.X
                If b.Z > tmShotMaxZ Then tmShotMaxZ = b.Z
                If tmShotOut = "" And b.Y < Eval(s(1)).Y - 160 And b.VelY < 0 Then tmShotOut = " | out at (" & Round(b.X) & "," & Round(b.Y) & ") heading " & Round(Atn(b.VelX / -b.VelY) * 57.2958) & " speed " & Round(Sqr(b.VelX ^ 2 + b.VelY ^ 2))
                For nm = 0 To 5
                    If tmShotCross(nm) = "-" And b.Y < tmShotLines(nm) And b.VelY < 0 Then tmShotCross(nm) = CStr(Round(b.X))
                Next
            End If
            If GameTime - tmT0 < 4000 Then Exit Sub
            tmShotHit = ""
            For Each nm In Split(s(5), " ")
                If TMHitCount(nm) > tmShotCounts(nm) Then tmShotHit = tmShotHit & nm & " "
            Next
            If tmShotHit = "" Then tmShotHit = "nothing listed"
            QA "SHOT " & s(1) & " flip at " & s(4) & " ms, ball " & tmShotFrom & " -> " & Trim(tmShotHit) & " | highest (" & Round(tmShotMinX) & "," & Round(tmShotMinY) & "), top z " & Round(tmShotMaxZ) & tmShotOut & " | x at y 1400/1200/1000/800/600/400: " & Join(tmShotCross, "/")
            TMNextStep
        Case "gamesnext"
            If GameTime - tmPT < 5000 Then Exit Sub
            If tmGamesI >= s(1) Then
                tmCPUForce = False: tmTest = True: BallsPerGame = tmGamesB: StartGame
                TMNextStep
                Exit Sub
            End If
            If tmGamesI = 0 Then tmGamesB = BallsPerGame
            tmGamesI = tmGamesI + 1: Credits = 1: BallsPerGame = s(2): tmCPUForce = True
            TMSnapshotHits: TMCPULadderClear: tmCPUDiary = ""
            StartPressed
            tmGamesBall = 1: tmT0 = GameTime: tmGT = GameTime: tmPT = GameTime: tmPlayS0 = 0: tmGamesLast = 0
            tmSub = "gameswatch"
        Case "gameswatch"
            TMCPULadderPoll
            For Each nm In tmHits.Keys ' what the ball touched last, for the diary
                If tmHits(nm) <> tmGamesSeen(nm) Then tmGamesSeen(nm) = tmHits(nm): tmGamesHit = nm: tmGamesHitT = GameTime
            Next
            For Each b In GetBalls ' where each ball goes down: left lane, middle or right lane
                If b.Y > 1900 And b.Y < 2000 And b.X < 800 And b.VelY > 0 And GameTime - tmGamesDownT > 700 Then tmGamesDownT = GameTime: TMCPUNote "LOST at x " & Round(b.X) & " after " & tmGamesHit & " " & (GameTime - tmGamesHitT) & " ms"
            Next
            If tmCPUDiary <> "" Then QA "DIARY " & (GameTime - tmT0) \ 1000 & " s ball " & BallNumber & ": " & tmCPUDiary: tmCPUDiary = ""
            If gameOver Or BallNumber <> tmGamesBall Then
                If gameOver Then nm = PlayerScore(1) Else nm = tmScore
                QA "GAME " & tmGamesI & " BALL " & tmGamesBall & " of " & BallsPerGame & ": " & (GameTime - tmGT) \ 1000 & " s, +" & (nm - tmPlayS0) & tmGamesProg
                tmGamesBall = BallNumber: tmGT = GameTime: tmPlayS0 = nm
            End If
            If Not gameOver Then tmGamesProg = TMCPUProgress()
            If GameTime - tmPT >= 5000 Then tmPT = GameTime: QA "PLAY " & (GameTime - tmT0) \ 1000 & " s: ball " & BallNumber & ", score " & tmScore & ", balls " & TMBallCount() & " " & TMWhere() & TMCPUProgress()
            If Not gameOver And GameTime - tmT0 < 1200000 Then Exit Sub
            QA "LADDER " & tmGamesI & ": " & TMCPULadder()
            QA "GAME " & tmGamesI & " RESULT: " & PlayerScore(1) & " in " & (GameTime - tmT0) \ 1000 & " s" & TMHitsSince() & tmGamesProg
            Check gameOver, "the computer player plays game " & tmGamesI & " to game over | score " & PlayerScore(1)
            tmPT = GameTime: tmSub = "gamesnext"
        Case "playersnext"
            If GameTime - tmPT < 5000 Then Exit Sub
            tmGamesB = BallsPerGame: BallsPerGame = s(2): Credits = s(1)
            For tmPlN = 1 To s(1): StartPressed: Next
            Check PlayerCount = s(1) And Credits = 0, s(1) & " credits make " & s(1) & " players | " & PlayerCount
            tmPlP = 1: tmPlB = 1: tmPlN = 1: tmPlBad = 0: tmPlOpen = 0: tmPlFlips = 0: tmPlWas = False: tmPlUp = False: tmPlPull = 0: tmPlRest = 0: tmPlGone = 0: tmPlHand = 1: tmPlHeld = 0: tmPlEnd = 0
            tmPlTurnT = GameTime: tmT0 = GameTime: tmPT = GameTime: tmSub = "playerswatch"
        Case "playerswatch"
            If Not gameOver And (CurrentPlayer <> tmPlP Or BallNumber <> tmPlB) Then
                If CurrentPlayer <> tmPlP Mod PlayerCount + 1 Or BallNumber <> tmPlB + TMIf2(tmPlP = PlayerCount, 1, 0) Then tmPlBad = tmPlBad + 1
                QA "TURN " & (GameTime - tmT0) \ 1000 & " s: player " & CurrentPlayer & TMIf2(TMCPUTurn(), " (CPU)", "") & " ball " & BallNumber & ", player " & tmPlP & " has " & PlayerScore(tmPlP) & ", flipper keys held " & tmPlUp & ", message " & lastAward
                tmPlP = CurrentPlayer: tmPlB = BallNumber: tmPlN = tmPlN + 1: tmPlTurnT = GameTime: tmPlHand = TMIf2(TMCPUTurn(), 0, 1): tmPlRest = 0: tmPlPull = 0
                If TMCPUTurn() And tmPlUp Then tmPlHeld = tmPlHeld + 1
            End If
            If gameOver Or GameTime - tmT0 > 480000 Then
                If tmPlUp Then TMPlKey "KeyUp", "LeftFlipperKey": TMPlKey "KeyUp", "RightFlipperKey": tmPlUp = False
                If tmPlEnd = 0 Then tmPlEnd = GameTime
                If GameTime - tmPlEnd < 500 Then Exit Sub ' the flippers need a moment to fall
                Check gameOver And tmPlN = s(1) * s(2) And tmPlBad = 0, "the game of " & s(1) & " goes round in order to game over | " & tmPlN & " turns, " & tmPlBad & " out of order, " & (GameTime - tmT0) \ 1000 & " s, scores " & PlayerScore(1) & " " & PlayerScore(2) & " " & PlayerScore(3) & " " & PlayerScore(4)
                Check tmPlOpen = 0, "the CPU or person choice stays settled after the launch"
                Check tmPlFlips > 0, "the CPU plays its own balls | " & tmPlFlips & " flips; its turn began " & tmPlHeld & " times with a person still holding the flippers"
                Check TMFlippersAt(False), "flippers at rest at the end"
                tmTest = True: BallsPerGame = tmGamesB: TMCPUGameStart: StartGame
                TMNextStep
                Exit Sub
            End If
            If GameTime - tmPT >= 5000 Then tmPT = GameTime: QA "PLAY player " & CurrentPlayer & " ball " & BallNumber & " score " & tmScore & " " & TMBallCount() & " balls " & TMWhere()
            If tmPlGone > 0 And GameTime - tmPlGone > 1500 And TMCPUPicking() Then tmPlOpen = tmPlOpen + 1
            If tmPlUp And TMCPUTurn() And GameTime - tmPlTurnT > 1000 Then TMPlKey "KeyUp", "LeftFlipperKey": TMPlKey "KeyUp", "RightFlipperKey": tmPlUp = False ' the person lets go in the CPU's turn
            If TMCPUTurn() Then
                If tmPlHand = 0 And GameTime - tmPlTurnT > 500 Then tmPlHand = 1: Check TMFlippersAt(False) And Not leftDown And Not rightDown, "the CPU's turn starts with both flippers down | keys still held " & tmPlUp
                If leftDown And Not tmPlWas Then tmPlFlips = tmPlFlips + 1
                tmPlWas = leftDown
                Exit Sub
            End If
            If TMCPUPicking() And Not tmCPUP(2) Then TMPlKey "KeyDown", "LeftFlipperKey": TMPlKey "KeyUp", "LeftFlipperKey": QA "PICKED " & TMCPUPickText()
            ' a person: pulls the plunger, and swings both flippers when the ball is near them (held while it goes down between them)
            If tmPlPull > 0 Then
                If GameTime - tmPlPull > 900 Then TMPlKey "KeyUp", "PlungerKey": tmPlPull = 0: tmPlRest = 0: If tmPlGone = 0 Then tmPlGone = GameTime
            ElseIf TMBallAtRelease() Then
                If tmPlRest = 0 Then tmPlRest = GameTime
                If GameTime - tmPlRest > 1200 Then TMPlKey "KeyDown", "PlungerKey": tmPlPull = GameTime
            Else
                tmPlRest = 0
            End If
            tmPlWant = False
            For Each b In GetBalls
                If b.X < 800 And (b.Y > 1850 Or (b.Y > 1550 And GameTime Mod 2000 < 1000)) Then tmPlWant = True
            Next
            If GameTime - tmPlTurnT < 600 Or TMBallCount() = 0 Then tmPlWant = tmPlUp ' still holding on while the drained ball is counted
            If tmPlWant <> tmPlUp Then tmPlUp = tmPlWant: TMPlKey TMIf2(tmPlUp, "KeyDown", "KeyUp"), "LeftFlipperKey": TMPlKey TMIf2(tmPlUp, "KeyDown", "KeyUp"), "RightFlipperKey"
        Case "mbwatch"
            If TMBallCount() > tmMBMax Then tmMBMax = TMBallCount()
            ' a heartbeat every 5 s: multiball can run past the driver's 20 s no-trace stall rule (gemcavern2)
            If GameTime - tmPT >= 5000 Then tmPT = GameTime: QA "MB " & TMBallCount() & " balls on the table, " & tmBIP & " in play after " & (GameTime - tmT0) & " ms"
            If tmMBMax < s(1) And GameTime - tmT0 < 15000 Then Exit Sub
            If tmMBMax >= s(1) And tmMBActive And GameTime - tmT0 < s(2) Then Exit Sub
            If tmMBMax < s(1) Then
                Check False, "multiball puts " & s(1) & " balls in play | most seen " & tmMBMax
            Else
                Check True, "multiball puts " & s(1) & " balls in play | most seen " & tmMBMax
                Check Not tmMBActive, "multiball ends when the balls drain back to one | " & (GameTime - tmT0) & " ms, " & TMBallCount() & " on the table"
            End If
            TMNextStep
        Case "ridewatch"
            Set b = TMBall()
            Dim tmRideN: tmRideN = UBound(Split(s(9), ";")) + 1
            Dim tmRideWhy: tmRideWhy = ""
            If Not b Is Nothing Then
                If b.Z > tmMaxZ Then tmMaxZ = b.Z: tmMaxZAt = "(" & Round(b.X) & "," & Round(b.Y) & ")"
                tmRideI = TMCheckpoints(b, s(9), tmRideI)
                If TMBallSpeed() < 0.3 Then
                    If tmRideStopT = 0 Then tmRideStopT = GameTime
                    If GameTime - tmRideStopT > 1000 Then tmRideWhy = "stopped at " & TMWhere()
                Else
                    tmRideStopT = 0
                End If
            End If
            If tmDrains > tmD0 Then tmRideWhy = "drained"
            If tmRideI < tmRideN And tmRideWhy = "" And GameTime - tmT0 < s(8) Then Exit Sub
            If tmRideI < tmRideN And tmRideWhy = "" Then tmRideWhy = "still going at " & s(8) & " ms, at " & TMWhere()
            If s(11) <> "" And tmRideI >= tmRideN Then ' the wire ends in the air: the ball must land in the lane of switch s(11)
                If tmRideAt = "" And TMHitCount(s(11)) > tmH0 Then tmRideAt = (GameTime - tmT0) & " ms, at " & TMWhere(): tmRideHop = 0: tmRideLand = 0
                If tmRideAt <> "" And Not b Is Nothing Then
                    If tmRideLand = 0 And b.Z < b.Radius + 4 Then tmRideLand = b.Y
                    If tmRideLand > 0 And b.Z > tmRideHop Then tmRideHop = b.Z
                End If
                Dim tmRideLow: tmRideLow = False
                If Not b Is Nothing Then tmRideLow = (b.Y > Eval(s(11)).Y + 170)
                If Not tmRideLow And tmRideWhy = "" And GameTime - tmT0 < s(8) Then Exit Sub
                Check tmRideAt <> "", "wireform " & s(1) & ": a ball entering at speed " & s(7) & " drops off the end and hits " & s(11) & " | " & tmRideAt & " " & tmRideWhy
                Dim tmRideIn: tmRideIn = False
                If tmRideLow Then tmRideIn = Abs(b.X - s(12)) < Abs(Eval(s(11)).X - s(12)) - 25
                Check tmRideIn, "wireform " & s(1) & ": at speed " & s(7) & " the ball stays in the inlane down to the flipper | landed at y " & Round(tmRideLand) & ", highest after landing " & Round(tmRideHop) & ", at " & TMWhere() & " " & tmRideWhy
            End If
            If tmRideI >= tmRideN Then
                Check True, "wireform " & s(1) & ": a ball entering at speed " & s(7) & " rides it to the exit | " & (GameTime - tmT0) & " ms, top height " & Round(tmMaxZ)
            ElseIf s(10) = 1 Then
                Check False, "wireform " & s(1) & ": a ball entering at speed " & s(7) & " rides it to the exit | reached checkpoint " & tmRideI & " of " & tmRideN & ", top height " & Round(tmMaxZ) & " at " & tmMaxZAt & ", " & tmRideWhy
            Else
                QA "NOTE wireform " & s(1) & " at speed " & s(7) & ": reached checkpoint " & tmRideI & " of " & tmRideN & ", top height " & Round(tmMaxZ) & ", " & tmRideWhy
            End If
            If tmRideWhy <> "" And tmRideWhy <> "drained" Then TMSendToDrain
            TMNextStep
        Case "gatewait" ' let the gate swing, then roll the ball down the outlane
            If GameTime - tmT0 < 400 Then Exit Sub
            TMShoot s(2), s(3), s(4), s(5)
            tmT0 = GameTime
            tmSub = "gatewatch"
        Case "gatewatch"
            Set b = TMBall()
            Dim tmInlane: tmInlane = False
            If Not b Is Nothing Then tmInlane = ((b.X - s(7)) * s(10) > 15 And b.Y > s(8) And b.Y < s(8) + 150) ' s(10): +1 inlane is to the right of the pivot (left gate), -1 to the left ' just below the pivot: an outlane ball only crosses left much lower down
            If tmDrains = tmD0 And Not tmInlane And GameTime - tmT0 < s(9) Then Exit Sub
            If s(6) = 1 Then
                Check tmDrains > tmD0 And Not tmInlane, s(1) & " open: a ball down the outlane drains | " & (GameTime - tmT0) & " ms" & TMIf(tmInlane, " | went into the inlane instead", "")
                If s(11) <> "" Then Check TMHitCount(s(11)) > tmH0, s(11) & " fires when a ball rolls down the open outlane | fired " & (TMHitCount(s(11)) - tmH0) & " times"
            Else
                Check tmInlane, s(1) & " closed: a ball down the outlane is turned into the inlane | " & (GameTime - tmT0) & " ms" & TMIf(tmDrains > tmD0, " | drained instead", TMIf(tmInlane, "", " | at " & TMWhere()))
            End If
            TMNextStep
        Case "launchnext"
            If tmLaunchI >= s(2) Then
                If TMFullPull(s) Then Check tmLaunchLane = 0, "full plunges (" & TMPull(s) & ") all leave the shooter lane | " & (s(2) - tmLaunchLane) & " of " & s(2)
                If Not TMFullPull(s) And tmLaunchLane > 0 Then QA "NOTE " & TMPull(s) & " plunges: " & tmLaunchLane & " of " & s(2) & " stayed in the shooter lane"
                If TMFullPull(s) And tmWFCps <> "" Then Check tmWFFull = s(2), "full plunges (" & TMPull(s) & ") ride " & tmWFName & " to its exit | " & tmWFFull & " of " & s(2)
                If tmLaunchN > 0 Then Check tmLaunchNoChance = 0, TMPull(s) & " plunges reach a flipper before draining | " & (tmLaunchN - tmLaunchNoChance) & " of " & tmLaunchN & " gave the player a chance"
                TMNextStep
                Exit Sub
            End If
            If Not TMBallAtRelease() Then Exit Sub
            Plunger.PullBack
            tmPLast = -1: tmPT = GameTime
            tmT0 = GameTime: tmD0 = tmDrains: tmLeftLane = False: tmChance = "": tmMinY = 99999: tmFirstLow = "": tmMaxZ = 0: tmMaxZAt = "": tmStopT = 0: tmStopNoted = False: tmMaxV = 0: tmWFI = 0: tmNudges = 0
            tmSub = "launchpull"
        Case "launchpull"
            If TMPct(s) Then
                ' power: 100% holds until the plunger stops moving (that position is full); less fires at that fraction of full
                If Plunger.Position <> tmPLast Then tmPLast = Plunger.Position: tmPT = GameTime
                If s(1) >= 100 Then
                    If GameTime - tmPT < 150 And GameTime - tmT0 < 3000 Then Exit Sub
                    tmPMax = Plunger.Position
                Else
                    If IsEmpty(tmPMax) Then tmPMax = 25
                    If Plunger.Position < tmPMax * s(1) / 100 And GameTime - tmT0 < 3000 Then Exit Sub
                End If
            ElseIf GameTime - tmT0 < s(1) Then
                Exit Sub
            End If
            Plunger.Fire
            tmT0 = GameTime: tmSwLog = ""
            tmSub = "launchwatch"
        Case "launchwatch"
            Set b = TMBall()
            If Not b Is Nothing Then
                If b.X < tmLaneX Then tmLeftLane = True
                If b.Y < tmMinY Then tmMinY = b.Y
                If b.Z > tmMaxZ Then tmMaxZ = b.Z: tmMaxZAt = "(" & Round(b.X) & "," & Round(b.Y) & ")" ' above 25 = the ball rode a ramp
                If TMBallSpeed() > tmMaxV Then tmMaxV = TMBallSpeed()
                If tmWFCps <> "" Then tmWFI = TMCheckpoints(b, tmWFCps, tmWFI)
                ' A ball that stops away from the shooter lane's release is nudged, as a player would (user 2026-12-18: a ball
                ' may get stuck if a nudge frees it). Still 1.5 s -> nudge (up to 3, each from another side); moving again ->
                ' NOTE that a nudge freed it; still after 3 nudges -> FAIL.
                If Sqr(b.VelX ^ 2 + b.VelY ^ 2) < 0.3 And Not TMBallAtRelease() Then
                    If tmStopT = 0 Then tmStopT = GameTime
                    If GameTime - tmStopT > 1500 And Not tmStopNoted Then
                        If tmNudges = 0 Then tmStuckAt = TMWhere()
                        If tmNudges < 3 Then
                            Nudge Array(0, 90, 270)(tmNudges), 3: tmNudges = tmNudges + 1: tmStopT = GameTime
                        Else
                            Check False, TMPull(s) & " plunge: the ball stuck at " & tmStuckAt & " and 3 nudges did not free it": tmStopNoted = True
                        End If
                    End If
                Else
                    If tmNudges > 0 And Not tmStopNoted And Sqr(b.VelX ^ 2 + b.VelY ^ 2) > 1 Then QA "NOTE " & TMPull(s) & " plunge: ball stuck at " & tmStuckAt & ", " & tmNudges & " nudge(s) freed it": tmStopNoted = True
                    tmStopT = 0
                End If
                If tmLeftLane And tmFirstLow = "" And b.Y > tmLowY Then tmFirstLow = "(" & Round(b.X) & "," & Round(b.Y) & ")"
                If tmChance = "" Then tmChance = TMFlipperReach(b)
            End If
            If tmDrains = tmD0 And Not (Not tmLeftLane And GameTime - tmT0 > 3000 And TMBallAtRelease()) And GameTime - tmT0 < 12000 Then Exit Sub
            If Not tmLeftLane Then
                tmLaunchLane = tmLaunchLane + 1
                QA "LAUNCH " & TMPull(s) & ": stayed in the shooter lane (highest y " & Round(tmMinY) & ")"
                If tmDrains = tmD0 And Not TMBallAtRelease() Then TMSendToDrain
            Else
                tmLaunchN = tmLaunchN + 1
                If tmWFCps <> "" Then If tmWFI > UBound(Split(tmWFCps, ";")) Then tmWFFull = tmWFFull + 1
                ' Only a ball that drained without reaching a flipper counts against the table; one still up in the
                ' bumpers at 12 s has not drained.
                If tmChance = "" And tmDrains > tmD0 Then tmLaunchNoChance = tmLaunchNoChance + 1
                QA "LAUNCH " & TMPull(s) & ": highest y " & Round(tmMinY) & ", top speed " & Round(tmMaxV) & ", top height " & Round(tmMaxZ) & TMIf(tmMaxZ > 30, " at " & tmMaxZAt, "") & TMIf(tmWFCps <> "", ", " & tmWFName & " checkpoint " & tmWFI & " of " & (UBound(Split(tmWFCps, ";")) + 1), "") & ", first reached the lower playfield at " & tmFirstLow & ", " & TMIf(tmChance <> "", "reached " & tmChance, TMIf(tmDrains > tmD0, "NO flipper chance", "not down to the flippers yet")) & ", " & TMIf(tmDrains > tmD0, "drained after " & (GameTime - tmT0) & " ms", "still in play at 12 s") & ", first switches: " & Left(tmSwLog, 80)
                If tmDrains = tmD0 Then TMSendToDrain
            End If
            tmLaunchI = tmLaunchI + 1: tmT0 = GameTime
            tmSub = "launchnext"
        Case "sweepnext"
            If tmSweepI > UBound(tmSweep) Then
                Check tmSweepFails = 0, "free sweep: none of " & (UBound(tmSweep) + 1) & " shots was trapped (every ball drained or rolled back to the shooter lane) | trapped " & tmSweepFails & ", back in the lane " & tmSweepLane
                QA "sweep switch hits:" & tmSweepHits
                TMNextStep
                Exit Sub
            End If
            If Not TMBallAtRelease() Then Exit Sub
            tmOOB = tmOutOfBounds
            TMSnapshotHits
            TMShoot tmSweep(tmSweepI)(0), tmSweep(tmSweepI)(1), tmSweep(tmSweepI)(2), tmSweep(tmSweepI)(3)
            tmT0 = GameTime: tmD0 = tmDrains
            tmFlips = 0: tmRestT = 0: tmFlipK = 0: tmFlipNote = ""
            tmSub = "sweepwatch"
        Case "sweepwatch"
            If tmDrains = tmD0 And TMBallAtRelease() And GameTime - tmT0 > 500 Then ' rolled back down the open shooter lane: a player plunges again
                QA "SHOT " & (tmSweepI + 1) & " from (" & tmSweep(tmSweepI)(0) & "," & tmSweep(tmSweepI)(1) & ") v(" & tmSweep(tmSweepI)(2) & "," & tmSweep(tmSweepI)(3) & ") returned to the shooter lane after " & (GameTime - tmT0) & " ms" & TMHitsSince()
                tmSweepLane = tmSweepLane + 1
                TMSendToDrain
                tmSweepI = tmSweepI + 1
                tmSub = "sweepnext"
                Exit Sub
            End If
            ' A ball at rest on a flipper for 1 s is not trapped: the player would flip it. Press that flipper's key
            ' through the table's own key subs (nFozzy, sounds, rules), release after 250 ms, at most twice a shot.
            ' (Teleporting it to the drain instead skipped the flipper trigger's UnHit and left VPW's FlipperPolarity
            ' with a dead ball: a script error, Gem Cavern 2 run 20261220-003148.)
            If tmFlipK <> 0 Then
                If GameTime - tmFlipT < 250 Then Exit Sub
                Execute tmTableName & "_KeyUp " & tmFlipK
                tmFlipK = 0: tmRestT = 0: tmT0 = GameTime - 6000 ' 6 s more to drain
                Exit Sub
            End If
            If tmDrains = tmD0 And tmFlips < 2 Then
                Set b = TMBall()
                If Not b Is Nothing Then
                    If Abs(b.VelX) < 0.3 And Abs(b.VelY) < 0.3 Then
                        If tmRestT = 0 Then tmRestT = GameTime
                        If GameTime - tmRestT > 1000 And TMFlipperReach(b) <> "" Then
                            tmFlipNote = tmFlipNote & " | rested on " & TMFlipperReach(b) & " at (" & Round(b.X) & "," & Round(b.Y) & "), flipped"
                            If InStr(1, TMFlipperReach(b), "Left", 1) > 0 Then tmFlipK = LeftFlipperKey Else tmFlipK = RightFlipperKey
                            Execute tmTableName & "_KeyDown " & tmFlipK
                            tmFlipT = GameTime: tmFlips = tmFlips + 1
                            Exit Sub
                        End If
                    Else
                        tmRestT = 0
                    End If
                End If
            End If
            If tmDrains = tmD0 And GameTime - tmT0 < 12000 Then Exit Sub ' still in play after 12 s = trapped (the driver stalls at 20 s)
            QA "SHOT " & (tmSweepI + 1) & " from (" & tmSweep(tmSweepI)(0) & "," & tmSweep(tmSweepI)(1) & ") v(" & tmSweep(tmSweepI)(2) & "," & tmSweep(tmSweepI)(3) & ") " & TMIf(tmDrains > tmD0, "drained after " & (GameTime - tmT0) & " ms", "TRAPPED") & tmFlipNote & TMHitsSince()
            If tmDrains = tmD0 Then
                tmSweepFails = tmSweepFails + 1
                Set b = TMBall()
                If Not b Is Nothing Then QA "  trapped at (" & Round(b.X) & "," & Round(b.Y) & "," & Round(b.Z) & ") v(" & Round(b.VelX, 2) & "," & Round(b.VelY, 2) & "," & Round(b.VelZ, 2) & ") reach " & TMFlipperReach(b) & TMFlipperAngles()
                TMSendToDrain
            End If
            tmSweepI = tmSweepI + 1
            tmSub = "sweepnext"
    End Select
End Sub

Sub TMNextStep()
    ' The ball is left to drain on its own ("ready" moves it after 8 s if it has not). Teleporting a ball that sits on a
    ' rollover skips VPX's Unhit, which leaves the star sunk below the playfield (seen in alt01 run 20261217-104532).
    tmStep = tmStep + 1: tmT0 = GameTime
    tmSub = "ready"
End Sub

Function TMWhere()
    Dim b
    Set b = TMBall()
    If b Is Nothing Then TMWhere = "(no ball)" Else TMWhere = "(" & Round(b.X) & "," & Round(b.Y) & "," & Round(b.Z) & ") speed " & Round(TMBallSpeed(), 1)
End Function

' Next checkpoint index after ball b: checkpoints "x,y,z;..." (z = path floor) are passed in order; a checkpoint counts
' when the ball is within 40 of it and at its height (so the levels at a crossing are not confused).
Function TMCheckpoints(b, cps, i)
    Dim c, p
    c = Split(cps, ";")
    TMCheckpoints = i
    If i > UBound(c) Then Exit Function
    p = Split(c(i), ",")
    If Sqr((b.X - CDbl(p(0))) ^ 2 + (b.Y - CDbl(p(1))) ^ 2) < 40 And Abs(b.Z - b.Radius - CDbl(p(2))) < 30 Then TMCheckpoints = i + 1
End Function

' Launch steps: Array("launch", value, repeats[, "pct"]): value is a pull time in ms, or with "pct" a percentage of
' full plunger power (user: plunges are never below 50%).
Function TMPct(s)
    TMPct = False
    If UBound(s) >= 3 Then TMPct = (s(3) = "pct")
End Function
Function TMPull(s)
    If TMPct(s) Then TMPull = s(1) & "% power" Else TMPull = s(1) & " ms"
End Function
Function TMFullPull(s)
    If TMPct(s) Then TMFullPull = (s(1) >= 100) Else TMFullPull = (s(1) >= 1000)
End Function

Function TMBallSpeed()
    Dim b
    Set b = TMBall()
    TMBallSpeed = 0
    If Not b Is Nothing Then TMBallSpeed = Sqr(b.VelX ^ 2 + b.VelY ^ 2)
End Function

' A flipper "reaches" a ball inside the wedge its bat sweeps: within length + ball radius of the pivot, at an angle
' between its rest and raised angles (VPX angles: 0 = up the table, clockwise). A ball passing under or behind the
' flipper (an outlane or the drain funnel) is not reachable, however close it is.
Function TMFlipperAngles()
    Dim f
    TMFlipperAngles = ""
    For Each f In tmFlippers: TMFlipperAngles = TMFlipperAngles & " | " & f.Name & " at " & Round(f.CurrentAngle, 1): Next
End Function

Function TMFlipperReach(b)
    Dim f, d, ang, lo, hi
    TMFlipperReach = ""
    For Each f In tmFlippers
        d = Sqr((b.X - f.X) ^ 2 + (b.Y - f.Y) ^ 2)
        If d < f.Length + 25 And d > 10 Then
            ang = TMAtn2(b.X - f.X, f.Y - b.Y) * 180 / 3.14159265
            lo = f.StartAngle: hi = f.EndAngle
            If lo > hi Then lo = f.EndAngle: hi = f.StartAngle
            If ang >= lo - 8 And ang <= hi + 8 Then
                TMFlipperReach = f.Name
                Exit Function
            End If
        End If
    Next
End Function

' atan2 returning degrees-compatible radians in (-pi, pi]: angle of (x, y) measured from +y (up the table), clockwise.
Function TMAtn2(ByVal x, ByVal y)
    If y > 0 Then
        TMAtn2 = Atn(x / y)
    ElseIf y < 0 Then
        If x >= 0 Then TMAtn2 = Atn(x / y) + 3.14159265 Else TMAtn2 = Atn(x / y) - 3.14159265
    Else
        If x >= 0 Then TMAtn2 = 1.5707963 Else TMAtn2 = -1.5707963
    End If
End Function

Function TMIf(ByVal c, ByVal a, ByVal b)
    If c Then TMIf = a Else TMIf = b
End Function

Dim tmSnap, tmPlayS0, tmGamesI, tmGamesB, tmGamesBall, tmGamesProg, tmGamesLast
Sub TMSnapshotHits()
    Dim k
    Set tmSnap = CreateObject("Scripting.Dictionary")
    For Each k In tmHits.Keys
        tmSnap(k) = tmHits(k)
    Next
End Sub

Function TMHitsSince()
    Dim k, t, n
    For Each k In tmHits.Keys
        n = tmHits(k)
        If tmSnap.Exists(k) Then n = n - tmSnap(k)
        If n > 0 Then
            t = t & " " & k & "x" & n
            If InStr(tmSweepHits, " " & k) = 0 Then tmSweepHits = tmSweepHits & " " & k
        End If
    Next
    If t <> "" Then TMHitsSince = " | hits" & t
End Function

' where the test ball is when a hit or path check ends, so a failure says where the ball went
Dim tmMBMax: tmMBMax = 0
Dim tmGamesDownT: tmGamesDownT = 0
Dim tmShotBack
Dim tmGamesHit, tmGamesHitT, tmGamesSeen: Set tmGamesSeen = CreateObject("Scripting.Dictionary")
Dim tmPathMinY, tmPathTop
Dim tmTrailOn, tmTrailT, tmTrail
Dim tmShotFrom, tmShotCounts, tmShotHit, nm, tmShotMinY, tmShotMinX, tmShotMaxZ, tmShotCross, tmShotLines, tmShotOut
Function TMBallWhere()
    Dim b: Set b = TMBall()
    If b Is Nothing Then
        TMBallWhere = " | no ball"
    Else
        TMBallWhere = " | ball at (" & Round(b.X) & "," & Round(b.Y) & "," & Round(b.Z) & ") speed " & Round(Sqr(b.VelX * b.VelX + b.VelY * b.VelY), 1)
    End If
End Function
