' ---- TableMaker module: cabinet (B2S Server and DOF through VPX's controller.vbs) ----
' From ex46/ex53 (controller.vbs, LoadEM, SendCabinetEvent) and a community table builder's VPX table building guide: each event is
' sent twice, E<code> for solenoids and the shaker and E<code + 100> for LED lighting, so DOF can map them apart; the
' flipper events go off at game over. B2S passes cGameName to DOF as the ROM name: DOF's config row has this name.
' The numbers are TableMaker's standard (lib/cabinet.cjs); the effects live in DOF's config, per cabinet.
Const cGameName = "{{GAMENAME}}"
Const BallSize = 50, BallMass = 1 ' controller.vbs reads these when it loads (VPW convention)
ExecuteGlobal GetTextFile("controller.vbs")
{{EVENT_CONSTS}}
Dim tmCabSent: tmCabSent = 0
Dim tmMilestones: tmMilestones = {{MILESTONES}}
Dim tmMilestoneNext(4)   ' each player's own

Sub CabinetInit()
    B2SOff = {{B2SOFF}}
    LoadEM
End Sub

Sub CabinetExit()
    If B2SOn Then Controller.Stop
End Sub

' A standard event: the mechanical code and its lighting partner, pulsed, held on (DOFOn) or switched off (DOFOff).
Sub CabEvent(ByVal id, ByVal state)
    tmCabSent = tmCabSent + 1
    If state <> 0 Then TMBgEvent id ' backglass light show (modules/displays.vbs)
    If Not B2SOn Then Exit Sub
    DOF id, state
    DOF id + 100, state
End Sub

' The two halves on their own. A drain thumps at once, but its lights ("BALL LOST" on the matrix) wait until the ball is known to be lost,
' or a saved ball would show both (user 2026-12-28).
Dim tmLostShown: tmLostShown = 0
Sub CabDrainHit()
    tmCabSent = tmCabSent + 1
    If B2SOn Then DOF EvDrain, DOFPulse
End Sub
Sub CabBallLost()
    tmLostShown = tmLostShown + 1
    TMBgEvent EvDrain
    If B2SOn Then DOF EvDrain + 100, DOFPulse
End Sub

' A switch part: its standard event plus its own part code (E4xx), which carries the part's place.
Sub CabPart(ByVal id, ByVal part)
    CabEvent id, DOFPulse
    If B2SOn Then DOF part, DOFPulse
End Sub

' Scoring milestones: each threshold fires once a game for each player.
Sub CabScore(ByVal score)
    Dim p: p = TMPlayerIdx()
    Do While CLng(0 & tmMilestoneNext(p)) <= UBound(tmMilestones)
        If score < tmMilestones(CLng(0 & tmMilestoneNext(p))) Then Exit Do
        CabEvent EvMilestone1 + CLng(0 & tmMilestoneNext(p)), DOFPulse
        tmMilestoneNext(p) = CLng(0 & tmMilestoneNext(p)) + 1
    Loop
End Sub

' Attract: held on while no game runs; the flipper events go off with it so no solenoid stays latched.
Sub CabAttract(ByVal isOn)
    If isOn Then
        CabEvent EvFlipperLeft, DOFOff
        CabEvent EvFlipperRight, DOFOff
        CabEvent EvAttract, DOFOn
    Else
        CabEvent EvAttract, DOFOff
    End If
End Sub
