' ---- TableMaker module: the high score list (four places with initials, user 2026-12-28) ----
' At game over every score that makes the list goes on it at once. A person then enters three initials: the flippers change the letter (hold
' to run through them), Start takes it. The computer is entered as CPU. Nobody at the machine: after 45 seconds the entry closes by itself.
Const HSPlaces = 4, HSChars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ-", EntryIdleMs = 45000
Dim HSFirst: HSFirst = {{HIGH_SCORES}}   ' the scores to beat on a new table
Dim tmHS(4), tmHSName(4), tmHSWho(4)     ' tmHSWho: the player whose initials are still to come
Dim tmEntPlace, tmEntText, tmEntChar, tmEntT, tmEntHold, tmEntHoldT, tmEntOkT
tmEntPlace = 0: tmEntText = "": tmEntChar = 0: tmEntHold = 0

Sub TMHSLoad()
    Dim i, old
    For i = 1 To HSPlaces
        tmHS(i) = TMLoadNumber("HS" & i): tmHSName(i) = Left(LoadValue(SaveKey, "HSName" & i) & "", 3): tmHSWho(i) = 0
        If tmHS(i) = 0 Then tmHS(i) = HSFirst(i - 1): tmHSName(i) = ""
        If tmHSName(i) = "" Then tmHSName(i) = "---"
    Next
    ' a high score from before there was a list
    old = TMLoadNumber("HighScore")
    If TMLoadNumber("HS1") = 0 And old > 0 Then i = TMHSInsert(old, "---", 0)
    HighScore = tmHS(1)
End Sub
Sub TMHSSave()
    Dim i
    For i = 1 To HSPlaces: SaveValue SaveKey, "HS" & i, tmHS(i): SaveValue SaveKey, "HSName" & i, tmHSName(i): Next
    HighScore = tmHS(1): SaveValue SaveKey, "HighScore", HighScore
End Sub
Function TMHSInsert(ByVal score, ByVal name, ByVal who)   ' the place it got, 0 = not on the list
    Dim i, k: TMHSInsert = 0
    For i = 1 To HSPlaces
        If score > tmHS(i) Then
            For k = HSPlaces To i + 1 Step -1: tmHS(k) = tmHS(k - 1): tmHSName(k) = tmHSName(k - 1): tmHSWho(k) = tmHSWho(k - 1): Next
            tmHS(i) = score: tmHSName(i) = name: tmHSWho(i) = who: TMHSInsert = i
            TMHSSave: Exit Function
        End If
    Next
End Function

' from TMEndGame: best score first, so a place already given out never moves
Sub TMHSGameOver()
    Dim n, i, best, used(4)
    For i = 1 To HSPlaces: tmHSWho(i) = 0: Next
    For n = 1 To PlayerCount
        best = 0
        For i = 1 To PlayerCount
            If Not CBool(used(i)) Then
                If best = 0 Then
                    best = i
                ElseIf PlayerScore(i) > PlayerScore(best) Then
                    best = i
                End If
            End If
        Next
        used(best) = True
        If TMHSInsert(PlayerScore(best), TMIf2(TMIsCPU(best), "CPU", "---"), TMIf2(TMIsCPU(best), 0, best)) > 0 Then newHighScore = True
    Next
    TMEntNext
End Sub
Sub TMEntNext()
    Dim i, was: was = tmEntPlace: tmEntPlace = 0
    For i = HSPlaces To 1 Step -1
        If tmHSWho(i) > 0 Then tmEntPlace = i
    Next
    tmEntText = "": tmEntChar = 0: tmEntHold = 0: tmEntT = GameTime: tmEntOkT = GameTime + 700   ' a Start pressed as the game ends takes no letter
    If tmEntPlace = 0 And was > 0 Then attractPage = was: attractNext = GameTime + 2 * AttractPageMs   ' show the name on the list
End Sub
Sub TMEntDone()
    tmHSName(tmEntPlace) = Left(tmEntText & "---", 3): tmHSWho(tmEntPlace) = 0
    TMHSSave: TMEntNext: TMDisplayUpdate
End Sub
Function TMEntShow()   ' A [B] _
    TMEntShow = "[" & Mid(HSChars, tmEntChar + 1, 1) & "]"
    If Len(tmEntText) > 0 Then TMEntShow = Mid(tmEntText, 1, 1) & " " & TMEntShow
    If Len(tmEntText) > 1 Then TMEntShow = Mid(tmEntText, 1, 1) & " " & Mid(tmEntText, 2, 1) & " [" & Mid(HSChars, tmEntChar + 1, 1) & "]"
    If Len(tmEntText) < 2 Then TMEntShow = TMEntShow & " _"
    If Len(tmEntText) < 1 Then TMEntShow = TMEntShow & " _"
End Function
Sub TMEntStep(ByVal d)
    tmEntChar = (tmEntChar + d + Len(HSChars)) Mod Len(HSChars): tmEntT = GameTime: TMDisplayUpdate
End Sub
Function TMEntKey(ByVal keycode)   ' from KeyDown: True = the key belonged to the initials
    TMEntKey = False: If tmEntPlace = 0 Then Exit Function
    If keycode = LeftFlipperKey Or keycode = RightFlipperKey Then
        TMEntKey = True: tmEntHold = TMIf2(keycode = LeftFlipperKey, -1, 1): tmEntHoldT = GameTime + 500: TMEntStep tmEntHold
    ElseIf keycode = StartGameKey Then
        TMEntKey = True
        If GameTime < tmEntOkT Then Exit Function
        tmEntOkT = GameTime + 150
        tmEntText = tmEntText & Mid(HSChars, tmEntChar + 1, 1): tmEntT = GameTime
        If Len(tmEntText) >= 3 Then
            TMEntDone
        Else
            TMDisplayUpdate
        End If
    End If
End Function
Sub TMEntTick()   ' every 100 ms
    If tmEntPlace = 0 Then Exit Sub
    If tmEntHold <> 0 And GameTime >= tmEntHoldT Then tmEntHoldT = GameTime + 200: TMEntStep tmEntHold
    If GameTime - tmEntT > EntryIdleMs Then TMEntDone
End Sub
