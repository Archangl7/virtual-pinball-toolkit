' ---- TableMaker module: displays (lib/displays.cjs) ----
' {{LAYOUT_NOTE}}
' Backglass light show, driven from TMGameTimer (100 ms): attract chases the edge bulbs and cycles the feature lamps;
' in play the bulbs glow in a slow ambient chase, each cabinet event flashes its feature lamp, and big events
' (awards, milestones, skill shot, game start ...) burst the medallion and blink the whole ring.
' Lamps go through TMBgSet (modules/awards.vbs), which sends only changes and records them for the test.
Const TMBgOn = {{BG_ON}}, TMDmdEnabled = {{DMD_ON}}, TMFullDmdOn = {{FULLDMD_ON}}, TMDmdMode = "{{DMD_MODE}}"
Const BgChaseFirst = {{CHASE_FIRST}}, BgChaseCount = {{CHASE_COUNT}}, BgTitle = 46, BgMedallion = 47
Dim BgFeatures: BgFeatures = {{FEATURES}}
Dim tmBgStep, tmBgFlash, tmBgBurstUntil, tmBgShows, tmBgFlashes: tmBgStep = 0: tmBgBurstUntil = 0: tmBgShows = 0: tmBgFlashes = 0
Set tmBgFlash = CreateObject("Scripting.Dictionary")

Function TMBgEventLamp(ByVal id)
    TMBgEventLamp = 0
    Select Case id
{{EVENT_CASES}}
    End Select
End Function

' called from CabEvent for every standard cabinet event
Sub TMBgEvent(ByVal id)
    Dim lamp
    If Not TMBgOn Then Exit Sub
    lamp = TMBgEventLamp(id)
    If lamp > 0 Then tmBgFlash(lamp) = GameTime + 450: TMBgSet lamp, 1: tmBgFlashes = tmBgFlashes + 1
    Select Case id
        Case {{BIG_EVENTS}}: tmBgBurstUntil = GameTime + 1500: tmBgShows = tmBgShows + 1
    End Select
End Sub

Sub TMBgAnimate()
    Dim i, lit, burst, n
    If Not TMBgOn Or IsEmpty(gameOver) Then Exit Sub
    tmBgStep = tmBgStep + 1
    burst = GameTime < tmBgBurstUntil
    For i = 0 To BgChaseCount - 1
        If burst Then
            lit = (tmBgStep Mod 2 = 0)
        ElseIf gameOver Then
            lit = ((i + BgChaseCount - (tmBgStep Mod BgChaseCount)) Mod 7 = 0) Or ((i + BgChaseCount - (tmBgStep Mod BgChaseCount)) Mod 7 = 1)
        Else
            lit = ((i + (tmBgStep \ 3)) Mod 4 = 0)
        End If
        TMBgSet BgChaseFirst + i, TMIf2(lit, 1, 0)
    Next
    TMBgSet BgTitle, TMIf2(gameOver And Not burst, TMIf2(tmBgStep Mod 12 < 9, 1, 0), 1)
    TMBgSet BgMedallion, TMIf2(burst, tmBgStep Mod 2, TMIf2(gameOver, TMIf2(tmBgStep Mod 20 < 10, 1, 0), 0))
    n = UBound(BgFeatures) + 1
    For i = 0 To n - 1
        If tmBgFlash.Exists(BgFeatures(i)) Then
            If GameTime >= tmBgFlash(BgFeatures(i)) Then tmBgFlash.Remove BgFeatures(i)
        End If
        If tmBgFlash.Exists(BgFeatures(i)) Then
            lit = True
        ElseIf gameOver Then
            lit = ((tmBgStep \ 6) Mod n = i)
        Else
            lit = burst And (tmBgStep Mod 2 = 1)
        End If
        TMBgSet BgFeatures(i), TMIf2(lit, 1, 0)
    Next
End Sub
