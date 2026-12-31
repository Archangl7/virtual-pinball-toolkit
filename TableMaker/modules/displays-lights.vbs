' ---- TableMaker module: displays, shaped backglass lights (layout displays.backglass.lights; lib/displays.cjs) ----
' {{LAYOUT_NOTE}}
' Every light on the painted backglass is its own see-through picture. Driven from TMGameTimer (100 ms):
'   before a game  the lights come on one after another (BgSeq), then all together twice; the two words of the name take turns
'   in play        each light follows the game (TMBgPlay), a table event flashes its light (TMBgEvent), big events light the name and all the gems
'   tilt           dark
' A gem's own light (its steps, then won) comes from TMBgGems (lib/pup.cjs), the same numbers as on the score panel.
' Lamps go through TMBgSet (modules/awards.vbs), which sends only changes and records them for the test.
Const TMBgOn = {{BG_ON}}, TMDmdEnabled = {{DMD_ON}}, TMFullDmdOn = {{FULLDMD_ON}}, TMDmdMode = "{{DMD_MODE}}"
Const BgChaseFirst = {{CHASE_FIRST}}, BgChaseCount = {{CHASE_COUNT}}, BgTitle = 46, BgMedallion = 47   ' all gems from BgChaseFirst on; 46 and 47 are the name
Dim BgLights, BgSeq: BgLights = {{LIGHTS}}: BgSeq = {{SEQ}}
Dim tmBgStep, tmBgFlash, tmBgBurstUntil, tmBgShows, tmBgFlashes: tmBgStep = 0: tmBgBurstUntil = 0: tmBgShows = 0: tmBgFlashes = 0
Set tmBgFlash = CreateObject("Scripting.Dictionary")

Sub TMBgFlashOn(ByVal lamp)
    tmBgFlash(lamp) = GameTime + 450: TMBgSet lamp, 1: tmBgFlashes = tmBgFlashes + 1
End Sub

' called from CabEvent for every standard cabinet event
Sub TMBgEvent(ByVal id)
    If Not TMBgOn Or tmTilted Then Exit Sub
    Select Case id
{{EVENT_CASES}}
    End Select
    Select Case id
        Case {{BIG_EVENTS}}: tmBgBurstUntil = GameTime + 1500: tmBgShows = tmBgShows + 1
    End Select
End Sub

' is this light on in normal play? n = the animation step (100 ms), p = the player
Function TMBgPlay(ByVal id, ByVal n, ByVal p)
    TMBgPlay = False
    Select Case id
{{PLAY_CASES}}
    End Select
End Function

Function TMBgAttract(ByVal id, ByVal n)
    Dim k, c, i, m: k = n \ 4: m = UBound(BgSeq) + 1: c = k Mod (m + 4)
    TMBgAttract = False
    If id = BgTitle Then TMBgAttract = (k Mod 6 <> 2 And k Mod 6 <> 3): Exit Function
    If id = BgMedallion Then TMBgAttract = (k Mod 6 >= 2): Exit Function
    For i = 0 To m - 1
        If BgSeq(i) = id Then TMBgAttract = (c = i Or c = i + 1 Or c = m + 1 Or c = m + 3): Exit Function
    Next
    TMBgAttract = TMBgPlay(id, n, 0)   ' torches and the like go on
End Function

Sub TMBgAnimate()
    Dim i, id, lit, burst, p, n, half
    If Not TMBgOn Or IsEmpty(gameOver) Then Exit Sub
    tmBgStep = tmBgStep + 1: n = tmBgStep: p = TMPlayerIdx()
    burst = GameTime < tmBgBurstUntil: half = (n \ 2) Mod 2   ' 200 ms each half: lively, not a strobe
    For i = 0 To UBound(BgLights)
        id = BgLights(i)
        If tmBgFlash.Exists(id) Then
            If GameTime >= tmBgFlash(id) Then tmBgFlash.Remove id
        End If
        If tmTilted And Not gameOver Then
            lit = False
        ElseIf tmBgFlash.Exists(id) Then
            lit = True
        ElseIf burst And (id = BgTitle Or id = BgMedallion Or (id >= BgChaseFirst And id < BgChaseFirst + BgChaseCount)) Then
            lit = (id Mod 2 = half)
        ElseIf gameOver Then
            lit = TMBgAttract(id, n)
        Else
            lit = TMBgPlay(id, n, p)
        End If
        TMBgSet id, TMIf2(lit, 1, 0)
    Next
End Sub
