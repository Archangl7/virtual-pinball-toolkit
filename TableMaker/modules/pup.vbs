' ---- TableMaker module: full-picture score screen through PinUP Player (layout displays.pup, lib/pup.cjs) ----
' Pattern: a community table builder's PuPDMD guide (NailBuster's label calls). Everything is drawn from the script: the pack has pictures only, no triggers.
' Used only when PinUP is installed, the pack is in PUPVideos and PinUP's FullDMD screen (5) has been set up; else FlexDMD as before.
Const PupPack = "{{PUP_PACK}}", PupScr = 5, PupForce = {{PUP_FORCE}}
Dim PuPlayer, pupOn, pupWas, pupCartSeen, pupLaneT: pupLaneT = 0: pupOn = False: pupCartSeen = False

' "I have a matrix.bat" / "No matrix.bat" in the pack folder (user 2026-12-28): with an LED matrix the mine cart runs there and not here.
' The messages are this screen's own lettering; the matrix pictures are never shown here (tried 2026-12-28, not what the user meant).
Dim tmHasMatrix, pupLaneWas: tmHasMatrix = False: pupLaneWas = False

Function PupReady()   ' the pack is there, and screen 5 is no longer PinUP's small starting box
    Dim fso, f, ln, sec, w, x, root: PupReady = False
    On Error Resume Next
    Set fso = CreateObject("Scripting.FileSystemObject"): root = PuPlayer.GetRoot
    If Err.Number <> 0 Then Err.Clear: Exit Function
    If Right(root, 1) <> "\" Then root = root & "\"
    If Not fso.FileExists(root & PupPack & "\Background\background.png") Then Exit Function
    tmHasMatrix = fso.FileExists(root & PupPack & "\has-matrix.txt")   ' written by "I have a matrix.bat"; the pack itself never has it, so an update keeps the choice
    If PupForce Then PupReady = True: Exit Function
    Set f = fso.OpenTextFile(fso.GetParentFolderName(Left(root, Len(root) - 1)) & "\PinUpPlayer.ini")
    If Err.Number <> 0 Then Err.Clear: Exit Function
    Do Until f.AtEndOfStream
        ln = Trim(f.ReadLine)
        If Left(ln, 1) = "[" Then sec = UCase(ln)
        If sec = "[INFO5]" And InStr(1, ln, "ScreenWidth=", 1) = 1 Then w = CLng(Mid(ln, 13))
        If sec = "[INFO5]" And InStr(1, ln, "ScreenXPos=", 1) = 1 Then x = CLng(Mid(ln, 12))
    Loop
    f.Close
    PupReady = (w > 0 And Not (w = 800 And x = 50))
End Function

Function PupInit()
    PupInit = False
    If PupPack = "" Or (tmTest And Not PupForce) Then Exit Function
    On Error Resume Next
    Set PuPlayer = CreateObject("PinUpPlayer.PinDisplay")
    If Err.Number <> 0 Then Err.Clear: Exit Function
    On Error GoTo 0
    If Not PupReady() Then Exit Function
    On Error Resume Next
    PuPlayer.B2SInit "", PupPack
    If Err.Number <> 0 Then Err.Clear: Exit Function
    On Error GoTo 0
    Set pupWas = CreateObject("Scripting.Dictionary")
    pupOn = True: PupInit = True
    PuPlayer.playlistadd PupScr, "Background", 1, 0
    PuPlayer.playlistplayex PupScr, "Background", "background.png", 0, 1
    PuPlayer.SetBackGround PupScr, 1
    PuPlayer.LabelInit PupScr
    PuPlayer.SendMSG "{ ""mt"":301, ""SN"": 5, ""FN"":46, ""PA"":1 }"   ' room for the letters' outlines
    PupLayout
    PuPlayer.LabelShowPage PupScr, 1, 0, ""
End Function

' x, y = middle, in the picture's 1920x1080 pixels; a label is only sent when something about it changed
Sub PupPic(ByVal n, ByVal file, ByVal x, ByVal y, ByVal w, ByVal h, ByVal vis)
    Dim k: k = file & "|" & Round(x) & "|" & Round(y) & "|" & vis
    If pupWas.Exists(n) Then If pupWas(n) = k Then Exit Sub
    pupWas(n) = k
    On Error Resume Next
    PuPlayer.LabelSet PupScr, n, "PuPOverlays\\" & file & ".png", vis, "{'mt':2,'width':" & PupN(w / 19.2) & ",'height':" & PupN(h / 10.8) & ",'xpos':" & PupN(x / 19.2) & ",'ypos':" & PupN(y / 10.8) & "}"
End Sub
Function PupN(ByVal v): PupN = Replace(CStr(Round(v, 3)), ",", "."): End Function   ' a decimal point on every Windows language
Sub PupNewPic(ByVal n): PuPlayer.LabelNew PupScr, n, "", 50, RGB(100, 100, 100), 0, 1, 1, 0, 0, 1, 0: End Sub
Sub PupNewText(ByVal n, ByVal px, ByVal col, ByVal x, ByVal y)
    PuPlayer.LabelNew PupScr, n, "{{PUP_FONT}}", PupN(px / 10.8), col, 0, 1, 1, PupN(x / 19.2), PupN(y / 10.8), 1, 1
    PuPlayer.LabelSet PupScr, n, " ", 1, "{'mt':2,'shadowcolor':" & RGB(10, 8, 8) & ",'shadowtype':2,'xoffset':3,'yoffset':3}"
End Sub
Sub PupText(ByVal n, ByVal t, ByVal col, ByVal px)
    Dim k: k = t & "|" & col & "|" & px
    If pupWas.Exists(n) Then If pupWas(n) = k Then Exit Sub
    pupWas(n) = k: If t = "" Then t = " "
    On Error Resume Next
    PuPlayer.LabelSet PupScr, n, t, 1, "{'mt':2,'color':" & col & ",'size':" & PupN(px / 10.8) & "}"
End Sub

{{PUP_LAYOUT}}

Sub PupScore(ByVal t)   ' gold digit pictures in the window; empty while the cart is there
    Dim i, c, w, x: w = 0
    For i = 1 To Len(t): w = w + TMIf2(Mid(t, i, 1) = ",", 56, 122): Next
    x = 960 - w / 2
    For i = 0 To 10
        If i < Len(t) Then
            c = Mid(t, i + 1, 1)
            If c = "," Then PupPic "Dg" & i, "digit_comma", x + 28, 482, 96, 270, 1: x = x + 56 Else PupPic "Dg" & i, "digit_" & c, x + 61, 482, 162, 270, 1: x = x + 122
        Else
            PupPic "Dg" & i, "digit_0", 960, 482, 162, 270, 0
        End If
    Next
End Sub

' over the window: a message, with its gem beside it when it names one, otherwise the table's name
Sub PupMessage(ByVal t)
    Dim g, i, px, room: g = -1: room = 820
    For i = 0 To UBound(PupGemNames)
        If Left(t, Len(PupGemNames(i))) = PupGemNames(i) Then g = i
    Next
    If g >= 0 Then
        room = 640: If InStr(t, ": ") > 0 Then t = Mid(t, InStr(t, ": ") + 2)
    Else
        PupPic "MsgGem", "big_diamond", 700, 190, 220, 220, 0
    End If
    i = TMIf2(g >= 0, 0.95, 0.68)   ' a letter's width; the gem messages are in wide capitals
    px = 110: If Len(t) * px * i > room Then px = room / (Len(t) * i)
    If g >= 0 Then PupPic "MsgGem", "big_" & LCase(PupGemNames(g)), 1080 - Len(t) * px * i / 2 - 115, 190, 220, 220, 1   ' just left of the words
    PupText TMIf2(g >= 0, "MsgR", "Msg"), t, TMIf2(g >= 0, PupGemCol(TMIf2(g >= 0, g, 0)), RGB(255, 232, 160)), px
    PupText TMIf2(g >= 0, "Msg", "MsgR"), "", 0, 40
    PupPic "Title", "title", 960, 190, 1000, 180, TMIf2(t = "", 1, 0)
End Sub

Sub PupUpdate()   ' from TMDisplayUpdate
    Dim i, s, t, n
    If Not pupOn Then Exit Sub
    PupText "Top", dmdShown(0) & TMIf2(tmEntPlace > 0, "   " & dmdShown(3), ""), RGB(238, 226, 200), 40
    t = dmdShown(1): n = (t <> "" And IsNumeric(Replace(t, ",", "")))
    PupScore TMIf2(tmEntPlace > 0, TMFmt(tmHS(TMIf2(tmEntPlace > 0, tmEntPlace, 1))), TMIf2(n And Not pupCartSeen, t, ""))   ' the player's own box still shows it
    For i = 1 To 4
        If i > PlayerCount Then s = "-" Else s = TMFmt(TMIf2(i = CurrentPlayer And Not gameOver, tmScore, PlayerScore(i)))
        PupText "Pl" & i, s, TMIf2(i = CurrentPlayer And Not gameOver, RGB(255, 208, 90), RGB(238, 226, 200)), TMIf2(Len(s) > 9, 34, 42)
    Next
    PupText "Credits", UCase(CreditText()), RGB(238, 226, 200), 36
    If gameOver Then
        PupMessage TMIf2(n, dmdShown(2), t)
        PupText "Hint", TMIf2(n, dmdShown(3), dmdShown(2)), RGB(255, 208, 90), 40
        PupText "Ball", "", 0, 36: PupText "Bonus", "", 0, 36
    Else
        If GameTime < eventUntil Then PupMessage lastAward Else PupMessage TMIf2(TMCPUPicking(), TMCPUPickText(), "")
        PupText "Hint", TMIf2(TMCPUPicking(), "LEFT FLIPPER: CPU OR PERSON", PupHint()), RGB(255, 208, 90), 40
        PupText "Ball", "BALL " & BallNumber & " OF " & BallsPerGame, RGB(238, 226, 200), 36
        PupText "Bonus", "BONUS " & TMFmt(tmBonus * {{BONUS_UNIT}}) & "  x  " & tmMult, RGB(238, 226, 200), 36
    End If
    PupGems
End Sub

' every 50 ms: the cart, in step with the script's own clock (lib/gems.cjs), so what you see is what is judged
Sub PupTick()
    If Not pupOn Then Exit Sub
{{PUP_CART}}
End Sub
