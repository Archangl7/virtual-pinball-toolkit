' ---- TableMaker module: core (keys, ball serve, drain) ----
' From Exercise01's base.vbs, with the game module's hooks (credits, start, end of ball) and Fleep sounds (Exercise 26).
' {{TABLE}} is the table's script name; the flipper lines come from the layout.
Option Explicit
Randomize

Dim leftDown, rightDown, plungerDown, tmServes, tmDrains
tmServes = 0: tmDrains = 0

Sub {{TABLE}}_Init()
    ' TM:TEST-HOOK
    CabinetInit
    TroughInit
    TMCPULoad    ' is player 2 the computer? (lib/cpu.cjs)
    TMLiftInit   ' lifting ramps lowered until a ball is served (lib/lifts.cjs)
    TMGameStartup
End Sub

Function TMFlippersLive(): TMFlippersLive = (tmTest Or Not gameOver) And Not tmTilted: End Function

Sub {{TABLE}}_KeyDown(ByVal keycode)
    If TMEntKey(keycode) Then Exit Sub   ' initials for the high score list (modules/highscore.vbs)
    ' the computer player's turn: the person's flipper and plunger keys do nothing (lib/cpu.cjs presses them itself)
    If (keycode = LeftFlipperKey Or keycode = RightFlipperKey Or keycode = PlungerKey) And Not tmCPUPress Then
        If TMCPUTurn() Then Exit Sub
    End If
    ' player 2 has been added and the ball still waits on the plunger: the left flipper button picks person or CPU (lib/cpu.cjs)
    If keycode = LeftFlipperKey And Not tmCPUPress Then TMCPUSetupKey
    If keycode = AddCreditKey Or keycode = AddCreditKey2 Then AddCredit
    If keycode = StartGameKey Then StartPressed
    If keycode = LeftTiltKey Then Nudge 90, 1: SoundNudgeLeft: TMTiltNudge
    If keycode = RightTiltKey Then Nudge 270, 1: SoundNudgeRight: TMTiltNudge
    If keycode = CenterTiltKey Then Nudge 0, 1: SoundNudgeCenter: TMTiltNudge
    If keycode = LeftFlipperKey And Not leftDown And TMFlippersLive() Then
        leftDown = True
        CabEvent EvFlipperLeft, DOFOn
{{LEFT_UP}}
        TMRulesFlipper -1
    End If
    If keycode = RightFlipperKey And Not rightDown And TMFlippersLive() Then
        rightDown = True
        CabEvent EvFlipperRight, DOFOn
{{RIGHT_UP}}
        TMRulesFlipper 1
    End If
    If keycode = PlungerKey And Not plungerDown Then
        plungerDown = True
        Plunger.PullBack
        SoundPlungerPull
    End If
End Sub

Sub {{TABLE}}_KeyUp(ByVal keycode)
    If keycode = LeftFlipperKey Or keycode = RightFlipperKey Then tmEntHold = 0
    If (keycode = LeftFlipperKey Or keycode = RightFlipperKey Or keycode = PlungerKey) And Not tmCPUPress Then
        If TMCPUTurn() Then Exit Sub
    End If
    If keycode = LeftFlipperKey And leftDown Then
        leftDown = False
        CabEvent EvFlipperLeft, DOFOff
{{LEFT_DOWN}}
    End If
    If keycode = RightFlipperKey And rightDown Then
        rightDown = False
        CabEvent EvFlipperRight, DOFOff
{{RIGHT_DOWN}}
    End If
    If keycode = PlungerKey And plungerDown Then
        plungerDown = False
        Plunger.Fire
        CabEvent EvLaunch, DOFPulse
        SoundPlungerReleaseBall
    End If
End Sub

Sub ServeBall()
    If TMTroughOn Then ' physical trough (trough module): release a ball, or as soon as one reaches TroughK1
        If TroughK1.BallCntOver > 0 Then
            TroughRelease
        Else
            troughServePending = True
        End If
    Else
        BallRelease.Enabled = True
        BallRelease.CreateBall
        BallRelease.Kick 0, 0
        BallRelease.Enabled = False
        RandomSoundBallRelease BallRelease
    End If
    tmServes = tmServes + 1
    TMOnServe
End Sub

' Two balls can drain within one timer beat (multiball): each one is counted, or the game waits for ever for a ball that is gone
' (gemcavern2 run 20261222-211005).
Dim tmDrainWait: tmDrainWait = 0
Sub Drain_Hit()
    RandomSoundDrain Drain
    CabDrainHit   ' the lights follow in TMBallEnded, if the ball isn't saved
    ' off the ramp-sound list first, or its timer reads a ball that is gone (a community table builder's review 2026-12-29, bug 1)
    If Not TMTroughOn Then WRemoveBall ActiveBall.ID: Drain.DestroyBall
    tmDrains = tmDrains + 1
    tmDrainWait = tmDrainWait + 1
    Drain.TimerEnabled = True
End Sub

Sub Drain_Timer()
    tmDrainWait = tmDrainWait - 1
    If tmDrainWait <= 0 Then tmDrainWait = 0: Drain.TimerEnabled = False
    TroughDrainKick
    TMBallEnded
End Sub
