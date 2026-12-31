' ---- TableMaker module: switches (hit counts and score for every scoring component) ----
' The layout's slingshots, bumpers, targets and rollovers each get a generated event sub that calls TMSwitch.
' Hits are always counted (the test harness reads them); points only while a game runs.
Dim tmScore: tmScore = 0
Dim tmHits: Set tmHits = CreateObject("Scripting.Dictionary")

Dim tmSwLog: tmSwLog = "" ' the switches hit since the test last cleared it, in order (the harness reads it)
Sub TMSwitch(ByVal name, ByVal points)
    tmHits(name) = TMHitCount(name) + 1
    If Len(tmSwLog) < 300 Then tmSwLog = tmSwLog & name & " "
    If (gameOver And Not tmTest) Or tmTilted Then Exit Sub
    TMGemGlowHit name   ' a prop that glows on this switch (layout models[].glow_on); no score
    TMLiftSwitch name   ' lifting ramps and cave crashes (layout lifts, lib/lifts.cjs)
    TMGemSwitch name    ' the gem quest (layout gems, lib/gems.cjs)
    tmScore = tmScore + points
    CabScore tmScore
    TMCheckReplay
    TMBallSaveStart
    TMRulesFirstSwitch name
    TMMechSwitch name
    TMOnScore
    TMDisplayUpdate
End Sub

Function TMHitCount(ByVal name)
    If tmHits.Exists(name) Then TMHitCount = tmHits(name) Else TMHitCount = 0
End Function
