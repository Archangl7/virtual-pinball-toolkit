' Script samples for VPX 10.8 tables. Written for this toolkit: copy, rename and change them freely.
' Each part starts with a line "'## name". The guide and the skill files show the same parts.
' They follow how VPX and its core.vbs work; the logic was run outside VPX with stand-in parts, so test them on your table.

'## switches
' ROM table: each switch object is named after its number in the manual's switch matrix.
Sub sw16_Hit: Controller.Switch(16) = True: End Sub
Sub sw16_UnHit: Controller.Switch(16) = False: End Sub

'## pwm
' These lines go above LoadVPM, at the top of a ROM table's script.
Const UseVPMModSol = 2 ' real bulb fading for flashers, inserts and GI (VPinMAME 3.6 or newer); set those lights' Fader to LED (None)
Const UseSolenoids = 2
Const UseLamps = 1

'## flashers
' With UseVPMModSol = 2 the brightness arrives as 0 to 1 and goes straight into State. (The old setting 1 sends 0 to 255: divide by 255.)
SolModCallback(17) = "FlashLeftRamp"
SolModCallback(20) = "FlashTopArch"
Sub FlashLeftRamp(brightness): Flasher17.State = brightness: End Sub
Sub FlashTopArch(brightness): Flasher20.State = brightness: End Sub

'## rom-kicker
' A scoop or popper that the ROM fires. The ball stays in the kicker object, so an empty kick does nothing.
SolCallback(8) = "FireScoop" ' the solenoid number from the manual
Sub sw41_Hit
    Controller.Switch(41) = True
    SoundSaucerLock ' Fleep sound
End Sub
Sub sw41_UnHit: Controller.Switch(41) = False: End Sub
Sub FireScoop(isOn)
    If Not isOn Then Exit Sub
    If sw41.BallCntOver = 0 Then Exit Sub ' the ROM also fires while it searches for a lost ball
    sw41.KickZ 0, 45, 90, 0 ' direction, speed, 90 = straight up, start height: tune the speed
    SoundSaucerKick 1, sw41
End Sub

'## saucer
' No-ROM saucer: hold the ball, score, then kick in small steps. Needs a kicker "Saucer1" and a timer "SaucerTimer" (150 ms, off).
Dim saucerStep
Sub Saucer1_Hit
    saucerStep = 0
    SoundSaucerLock
    AddScore 500
    SaucerTimer.Enabled = True
End Sub
Sub SaucerTimer_Timer
    saucerStep = saucerStep + 1
    Select Case saucerStep
        Case 5 ' a short wait, so the player sees the ball sit there
            SoundSaucerKick 1, Saucer1
            DOF 120, DOFPulse
        Case 6
            Saucer1.Kick 170 + (Rnd * 4 - 2), 12 + Rnd ' a little different every time, like a real one
            SaucerTimer.Enabled = False
    End Select
End Sub

'## saucer-fast
' A fast ball should roll over the hole. Put this trigger just in front of Saucer1.
Sub SaucerGate_Hit
    Saucer1.Enabled = (Sqr(ActiveBall.VelX ^ 2 + ActiveBall.VelY ^ 2) < 10)
End Sub
Sub SaucerGate_UnHit: SaucerReset.Enabled = True: End Sub ' a timer, 300 ms, off
Sub SaucerReset_Timer: SaucerReset.Enabled = False: Saucer1.Enabled = True: End Sub

'## animate
' Baked (VLM) parts follow the real part. BP_... are the arrays the bake makes: the part and all its light maps.
Sub TurnZ(parts, angle): Dim p: For Each p In parts: p.RotZ = angle: Next: End Sub
Sub TurnX(parts, angle): Dim p: For Each p In parts: p.RotX = angle: Next: End Sub
Sub MoveZ(parts, offset): Dim p: For Each p In parts: p.TransZ = offset: Next: End Sub

Sub LeftFlipper_Animate: TurnZ BP_LFlipper, LeftFlipper.CurrentAngle: End Sub
Sub RightFlipper_Animate: TurnZ BP_RFlipper, RightFlipper.CurrentAngle: End Sub
Sub Gate1_Animate: TurnX BP_Gate1, Gate1.CurrentAngle: End Sub
Sub Bumper1_Animate: MoveZ BP_Bumper1, Bumper1.CurrentRingOffset: End Sub
Sub sw16_Animate: MoveZ BP_sw16, sw16.CurrentAnimOffset: End Sub
Sub Spinner1_Animate
    TurnX BP_Spinner1, Spinner1.CurrentAngle
    SpinnerShadow.Size_Y = 5 * Abs(Sin(Spinner1.CurrentAngle * 3.14159 / 180)) ' no shadow when the plate hangs edge-on
End Sub

'## room-light
' Baked parts ignore the Day/Night slider, so darken their material instead. Call RoomLightInit once in Table1_Init.
Dim roomMaterials, roomColours(1)
roomMaterials = Array("VLM.Bake.Active", "VLM.Bake.Solid")
Sub RoomLightInit
    Dim i, a, b, c, d, e, f, g, colour, h, j, k, l, m, n, o, p
    For i = 0 To UBound(roomMaterials)
        GetMaterial roomMaterials(i), a, b, c, d, e, f, g, colour, h, j, k, l, m, n, o, p
        roomColours(i) = CLng(Round(colour, 0)) ' the original, so repeated changes don't add up
    Next
End Sub
Sub RoomLight(level) ' 0 = dark, 1 = full
    Dim i, a, b, c, d, e, f, g, colour, h, j, k, l, m, n, o, p, x
    x = level: If x < 0.04 Then x = 0.04 ' never quite 0, or baked parts disappear instead of going dark
    If x > 1 Then x = 1
    For i = 0 To UBound(roomMaterials)
        GetMaterial roomMaterials(i), a, b, c, d, e, f, g, colour, h, j, k, l, m, n, o, p
        colour = RGB(Int((roomColours(i) And 255) * x), Int(((roomColours(i) \ 256) And 255) * x), Int(((roomColours(i) \ 65536) And 255) * x))
        UpdateMaterial roomMaterials(i), a, b, c, d, e, f, g, colour, h, j, k, l, m, n, o, p
    Next
End Sub

'## lane-light
' Dim balls inside the plunger lane. Call it from the frame timer, and set the four numbers to your own lane.
Const LaneLeft = 870, LaneRight = 930, LaneTop = 1260, LaneBottom = 2000
Sub LaneLight
    Dim b, x, g
    For Each b In GetBalls
        x = 1
        If b.X > LaneLeft And b.X < LaneRight And b.Y > LaneTop Then x = 1 - 0.5 * (b.Y - LaneTop) / (LaneBottom - LaneTop)
        If x < 0.5 Then x = 0.5
        g = Int(255 * x)
        b.Color = RGB(g, g, g)
    Next
End Sub

'## outlane-option
' An F12 option that moves an outlane post. Three invisible walls are the possible places; only one is solid at a time.
Sub Table1_OptionEvent(ByVal eventId)
    Dim choice, p, y
    choice = Table1.Option("Outlane posts", 0, 2, 1, 1, 0, Array("Easy", "Normal", "Hard"))
    PostEasy.Collidable = (choice = 0)
    PostNormal.Collidable = (choice = 1)
    PostHard.Collidable = (choice = 2)
    y = Array(1448, 1437, 1425)(choice) ' the post you see moves along with the one the ball hits
    For Each p In BP_OutlanePost: p.Y = y: Next
End Sub

'## vr-show
' VR parts show only in VR, desktop dressing only on a desktop, and neither on a cabinet. Call ShowRoom in Table1_Init.
Const VRPreview = False ' True shows the VR room on a normal screen while you build it; False before you release
Dim VRRoomOn
Sub ShowGroup(group, isOn): Dim part: For Each part In group: part.Visible = isOn: Next: End Sub
Sub ShowRoom
    VRRoomOn = (RenderingMode = 2) Or VRPreview
    ShowGroup VR_Cab, VRRoomOn
    ShowGroup DesktopParts, (Table1.ShowDT And Not VRRoomOn)
End Sub

'## vr-rooms
' More than one VR room: 0 = off, 1 = cabinet only, 2 = cabinet with a room. The pictures decide how the room looks.
Sub ChooseRoom(room, theme) ' theme: the start of four picture names, for example "Cave" for CaveFloor, CaveRoof ...
    ShowGroup VR_Cab, (VRRoomOn And room > 0)
    ShowGroup VR_Room, (VRRoomOn And room = 2)
    If room <> 2 Then Exit Sub
    VR_Floor.Image = theme & "Floor"
    VR_Roof.Image = theme & "Roof"
    VR_Wall_Left.Image = theme & "WallL"
    VR_Wall_Right.Image = theme & "WallR"
End Sub
