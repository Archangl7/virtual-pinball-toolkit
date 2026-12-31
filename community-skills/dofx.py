#!/usr/bin/env python3
"""dofx.py - DOF matrix-effect toolkit for an HD LED matrix.
EXAMPLE DEFAULTS, from one cabinet: 96x16, Custom MX 1 = toy 110, Brightness 40. Change CABINET below to match yours.
Parsing and effect-selection rules mirror DirectOutput's TableConfigSetting.cs / Configurator.cs.
  lint    STRING|file.json [--toy ID] [--ini DirectOutputConfig30.ini] [--shapes DirectOutputShapes.xml] [--hw 40]
  inspect table.json                    toys, triggers, and which toys each trigger drives
  set     table.json [--toy 110] --file fx.txt [--mode append|replace|replace-triggers] -o out.json
  ini     DirectOutputConfig30.ini [ROM ...] [--empty Combo6 --list]   per-output strings + layers used / empty ROMs
  rom     tablemappings.xml "table name"   table name -> DOF ROM name (EMs/originals)
  px      48-63 [0-7] [--size 96x16] | --cols 6 [--rows 2]   pixel ranges -> exact AL/AW/AT/AH
  hw      [COLOR ...] [--hw 40]          what each color really outputs (SwissLizards curve x Brightness)
  text    "JACKPOT" | "EXTRA|BALL" --trigger E150 --color Gold [--small] [--extra "1500 10"]   pixel-exact letters
  preview STRING|fx.txt [--size 96x16] --fire W23:150 [--fire S10@600:80] [--latch E101] [--hw 40]
          [--ms 3000] [--shapes xml --atlas png] [--gif rom.gif] -o out.gif [--sheet sheet.png]
"""
import sys, re, json, argparse, math, random

PALETTE = """black=000000 white=FFFFFF red=FF0000 lime=00FF00 blue=0000FF yellow=FFFF00 cyan=00FFFF magenta=FF00FF
silver=C0C0C0 gray=808080 olive=808000 green=008000 purple=800080 teal=008080 navy=000080 dark_red=8B0000
firebrick=B22222 crimson=DC143C tomato=FF6347 coral=FF7F50 indian_red=CD5C5C light_coral=F08080
dark_salmon=E9967A salmon=FA8072 light_salmon=FFA07A orange_red=FF4500 dark_orange=FF8C00 orange=FFA500
gold=FFD700 dark_golden_rod=B8860B golden_rod=DAA520 pale_golden_rod=EEE8AA dark_khaki=BDB76B khaki=F0E68C
yellow_green=9ACD32 dark_olive_green=556B2F olive_drab=6B8E23 lawn_green=7CFC00 green_yellow=ADFF2F
dark_green=006400 forest_green=228B22 lime_green=32CD32 light_green=90EE90 pale_green=98FB98
dark_sea_green=8FBC8F medium_spring_green=00FA9A spring_green=00FF7F sea_green=2E8B57 medium_sea_green=3CB371
light_sea_green=20B2AA dark_slate_gray=2F4F4F dark_cyan=008B8B aqua=00FFFF light_cyan=E0FFFF
dark_turquoise=00CED1 turquoise=40E0D0 medium_turquoise=48D1CC pale_turquoise=AFEEEE powder_blue=B0E0E6
cadet_blue=5F9EA0 steel_blue=4682B4 deep_sky_blue=00BFFF dodger_blue=1E90FF light_blue=ADD8E6 sky_blue=87CEEB
light_sky_blue=87CEFA midnight_blue=191970 dark_blue=00008B medium_blue=0000CD royal_blue=4169E1
blue_violet=8A2BE2 indigo=4B0082 dark_slate_blue=483D8B slate_blue=6A5ACD medium_slate_blue=7B68EE
medium_purple=9370DB dark_magenta=8B008B dark_violet=9400D3 dark_orchid=9932CC medium_orchid=BA55D3
thistle=D8BFD8 plum=DDA0DD violet=EE82EE orchid=DA70D6 medium_violet_red=C71585 pale_violet_red=DB7093
deep_pink=FF1493 light_pink=FFB6C1 pink=FFC0CB antique_white=FAEBD7 beige=F5F5DC bisque=FFE4C4
lemon_chiffon=FFFACD light_yellow=FFFFE0 peru=CD853F sandy_brown=F4A460 tan=D2B48C rosy_brown=BC8F8F
moccasin=FFE4B5 navajo_white=FFDEAD peach_puff=FFDAB9 misty_rose=FFE4E1 lavender_blush=FFF0F5 papaya_whip=FFEFD5
slate_gray=708090 light_slate_gray=778899 light_steel_blue=B0C4DE lavender=E6E6FA dim_gray=696969"""
# Builder-palette names; only some exist in their INI (see below)
MAYBE = """brown=800000 chart_reuse=7FFF00 medium_aqua_marine=66CDAA aqua_marine=7FFFD4 corn_flower_blue=6495ED
corn_silk=FFF8DC light_golden_rod=FAFAD2 saddle_brown=8B4513 sienna=A0522D chocolate=D2691E burly_wood=DEB887
dark_gray=A9A9A9 amber=FFBF00 maroon=800000 chartreuse=7FFF00 aquamarine=7FFFD4 cornflower_blue=6495ED
fuchsia=FF00FF hot_pink=FF69B4 blanched_almond=FFEBCD wheat=F5DEB3 cornsilk=FFF8DC burlywood=DEB887 linen=FAF0E6
old_lace=FDF5E6 seashell=FFF5EE mint_cream=F5FFFA floral_white=FFFAF0 alice_blue=F0F8FF ghost_white=F8F8FF
honeydew=F0FFF0 ivory=FFFFF0 azure=F0FFFF snow=FFFAFA gainsboro=DCDCDC light_gray=D3D3D3 white_smoke=F5F5F5"""
COLORS = dict(p.split("=") for p in PALETTE.split())
UNSURE = dict(p.split("=") for p in MAYBE.split())
# verified 2026-11-23: their INI [Colors DOF] = PALETTE + the first 13 MAYBE names below; the rest of MAYBE is NOT valid
COLORS.update({n: UNSURE[n] for n in "brown chart_reuse medium_aqua_marine aqua_marine corn_flower_blue corn_silk "
               "light_golden_rod saddle_brown sienna chocolate burly_wood dark_gray amber".split()})
SUGGEST = dict(p.split("=") for p in """maroon=brown fuchsia=magenta chartreuse=chart_reuse cornflower_blue=corn_flower_blue aquamarine=aqua_marine
burlywood=burly_wood cornsilk=corn_silk hot_pink=deep_pink white_smoke=white light_gray=silver light_grey=silver
grey=gray dark_grey=dark_gray honeydew=light_cyan ivory=light_yellow snow=white ghost_white=lavender
alice_blue=lavender azure=light_cyan gainsboro=silver wheat=navajo_white linen=antique_white
old_lace=antique_white seashell=misty_rose mint_cream=light_cyan floral_white=antique_white
blanched_almond=bisque rebecca_purple=dark_orchid darkblue=dark_blue darkgreen=dark_green dodgerblue=dodger_blue
golden_yellow=gold dark_sea=dark_sea_green deep_cyan=dark_cyan""".split())
TOYS = {1:"Start Button",8:"Flipper Left",9:"Flipper Right",10:"8 Bumper Center",11:"8 Bumper Left",12:"8 Bumper Right",
 13:"8 Bumper Back",14:"Knocker",15:"Shaker",16:"Gear",17:"Slingshot Left",18:"Slingshot Right",19:"Strobe",
 20:"3 Flasher Left",21:"3 Flasher Center",22:"3 Flasher Right",23:"5 Flasher Outside Left",24:"5 Flasher Left",
 25:"5 Flasher Center",26:"5 Flasher Right",27:"5 Flasher Outside Right",28:"RGB Flippers",29:"Exit",30:"Beacon",
 31:"RGB Undercab Smart",32:"Fan",33:"10 Bumper Middle Left",34:"10 Bumper Middle Center",35:"10 Bumper Middle Right",
 36:"10 Bumper Back Left",37:"10 Bumper Back Center",38:"10 Bumper Back Right",43:"Authentic Launch Ball",62:"Topper Bell",
 72:"RGB Undercab Complex",73:"RGB Left Magnasave",74:"PF Left Flashers MX",75:"PF Right Flashers MX",76:"PF Back Flashers MX",
 80:"PF Left Effects MX",81:"PF Right Effects MX",82:"PF Back Strobe MX",83:"PF Back Effects MX",84:"PF Back Beacon MX",
 85:"Flipper Button MX",87:"PF Back PBX MX",89:"Fire Button",90:"RGB Right Magnasave",91:"Magnasave Left MX",
 92:"Magnasave Right MX",96:"RGB Undercab Complex MX",106:"RGB Fire Button",107:"Fire MX",108:"Launch Ball MX",
 110:"Custom MX 1",111:"Custom MX 2",114:"Speaker MX",116:"PF Left Effects MX HD",117:"PF Right Effects MX HD",
 118:"PF Back Effects MX HD",119:"PF Logo Effects MX HD",120:"PF Logo Effects MX SD",121:"PF Left Flashers MX HD",
 122:"PF Right Flashers MX HD",123:"PF Back Flashers MX HD",124:"Custom MX 3",125:"Custom MX 4"}

CABINET = {"size": "96x16", "toy": "110", "hw": 40}  # Cabinet4.xml "HD matrix": 96x16, output 13 = Combo6; Brightness 40 (was 25 until 2026-11-23)
# DOF Curve.cs SwissLizardsLedCurve (FadingCurveName of every strip in their Cabinet4.xml)
CURVE = [int(x) for x in """0 1 1 1 1 1 1 2 2 2 2 3 3 3 4 4 4 5 5 5 6 6 7 7 8 8 9 9 10 10 11 11 12 12 13 13 14 14 15 15 16 16 17 17 18 18
19 19 20 20 21 21 22 22 23 23 24 24 25 25 26 27 28 29 30 30 31 32 33 34 35 36 36 37 38 39 40 41 42 43 43 44 45 46 47 48 49 50
51 52 52 53 54 55 56 57 58 59 60 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76 77 78 79 80 81 82 83 84 85 86 88 89 90 91 92
93 94 95 96 97 98 99 100 102 103 104 105 106 107 108 109 110 112 113 114 115 116 117 119 120 121 122 123 124 126 127 128 129
130 132 133 134 135 136 138 139 140 141 142 144 145 146 147 149 150 151 152 154 155 156 158 159 160 161 162 164 165 167 168
169 171 172 173 174 176 177 178 180 181 182 184 185 187 188 189 191 192 193 195 196 197 199 200 202 203 204 206 207 208 210
211 213 214 216 217 218 220 221 223 224 226 227 228 230 231 233 234 236 237 239 240 242 243 245 246 248 249 251 252 254 255""".split()]
def hw_out(v, b=40):  # LedStrip.SetOutputData: FadingTable[v], then * Brightness^2.2 (gamma), truncated to a byte
    return int(CURVE[max(0, min(255, int(v)))] * (b / 100) ** 2.2)
def hw_rgb(rgb, b=40): return tuple(hw_out(c, b) for c in rgb[:3])

def isint(s): return re.fullmatch(r"-?\d+", s) is not None
def split_layers(s):  # DOF SplitSettings: '/' outside brackets
    out, depth, cur = [], 0, ""
    for ch in s:
        depth += (ch == "(") - (ch == ")")
        if ch == "/" and depth <= 0: out.append(cur); cur = ""; depth = 0
        else: cur += ch
    out.append(cur)
    return [x.strip() for x in out if x.strip()]

def parse(raw, colors=COLORS):
    """Return dict of settings + errors(list) per DOF rules. errors => DOF drops this layer."""
    d = dict(raw=raw, trig="", color=None, color2=None, blinkflag=0, blink_ms=0, bpw=50, bl=0, dur=0, wait=0, mind=0, maxd=0,
             ext=0, fu=0, fd=0, layer=None, al=0, at=0, aw=100, ah=100, speed=100, speed_set=False, accel=0, dir=None,
             afden=0, afmin=0, afmax=0, affade=0, shp=None, plasma=False, aps=100, apd=100, bitmap=False, abl=0, abt=0,
             abw=-1, abh=-1, abf=0, aac=0, aaf_ms=30, aad="F", aas=1, aab="L", invert=False, nobool=False, inten=None,
             err=[], warn=[], fixed_on=False, vars=[])
    s = raw.strip()
    if s.startswith("("):
        dep = 0
        for i, ch in enumerate(s):
            dep += (ch == "(") - (ch == ")")
            if dep == 0: break
        if dep: d["err"].append("condition has no closing bracket"); return d
        d["trig"], s = s[:i + 1].upper(), s[i + 1:].strip()
    else:
        m = re.match(r"\S+(\s*\|\s*\S+)*", s)
        trig = re.sub(r"\s+", "", m.group(0)).upper(); s = s[m.end():].strip(); d["trig"] = trig
        if trig in ("ON", "1"): d["fixed_on"] = True
        elif trig in ("B", "BLINK"): d["fixed_on"] = True; d["blinkflag"] = -1; d["blink_ms"] = 1000
        elif trig in ("OFF", "0"): d["warn"].append("trigger OFF/0: layer disabled")
        else:
            for e in trig.split("|"):
                if not (len(e) > 1 and ((e[0] == "$" and re.fullmatch(r"\w+", e[1:])) or (e[0] in "LWSGMNEDCB" and isint(e[1:])))):
                    d["err"].append(f"bad trigger '{e}' (expected ON, W/S/L/E<n>, $Name, a|b list or (condition))")
    ints = 0
    for p in s.split():
        u = p.upper(); n2, n3 = u[2:], u[3:]
        if u == "BLINK":
            if d["dur"]: d["warn"].append("a number BEFORE Blink is a duration and Blink resets the interval to 1000 ms; write 'Blink <ms>' or '<total_ms> <count>'")
            d["blinkflag"] = -1; d["blink_ms"] = 1000
        elif u == "INVERT": d["invert"] = True
        elif u == "NOBOOL": d["nobool"] = True
        elif u[:3] == "APS" and isint(n3): d["aps"] = int(n3); d["plasma"] = True
        elif u[:3] == "APD" and isint(n3): d["apd"] = int(n3); d["plasma"] = True
        elif u[:3] == "APC" and len(u) > 3: d["color2"] = n3.lower(); d["plasma"] = True
        elif u[:3] == "SHP" and len(u) > 3: d["shp"] = n3.lower()
        elif u[:3] in ("ABT", "ABL", "ABW", "ABH", "ABF") and isint(n3): d[u[:3].lower()] = int(n3); d["bitmap"] = True
        elif u[:3] == "AAS" and isint(n3): d["aas"] = int(n3); d["bitmap"] = True
        elif u[:3] == "AAC" and isint(n3): d["aac"] = int(n3); d["bitmap"] = True
        elif u[:3] == "AAF" and isint(n3): d["aaf_ms"] = 1000 // max(10, int(n3)); d["bitmap"] = True
        elif len(u) == 4 and u[:3] == "AAD" and u[3] in "FRD": d["aad"] = u[3]; d["bitmap"] = True
        elif len(u) == 4 and u[:3] == "AAB" and u[3] in "OLC": d["aab"] = u[3]; d["bitmap"] = True
        elif u[:5] in ("AFDEN", "AFMIN", "AFMAX") and isint(u[5:]): d[u[:5].lower()] = int(u[5:])
        elif u[:6] == "AFFADE" and isint(u[6:]): d["affade"] = int(u[6:])
        elif u[:2] in ("AT", "AL", "AW", "AH") and isint(n2): d[u[:2].lower()] = max(0, min(100, int(n2)))
        elif u[:2] == "AA" and isint(n2): d["accel"] = int(n2)
        elif u[:3] == "ASA" and isint(n3): d["accel"] = int(n3)
        elif u[:2] == "AS" and isint(n2): d["speed"] = max(1, min(10000, int(n2))); d["speed_set"] = True
        elif u[:3] == "ASS" and isint(n3): d["speed"] = max(1, min(10000, int(n3))); d["speed_set"] = True
        elif len(u) > 5 and u[:3] == "ASS" and u.endswith("MS") and isint(u[3:-2]):
            d["speed"] = max(10, min(100000, 100000 // max(1, int(u[3:-2])))); d["speed_set"] = True
        elif len(u) == 3 and u[:2] == "AD" and u[2] in "LRUD": d["dir"] = u[2]
        elif len(u) == 4 and u[:3] == "ASD" and u[3] in "LRUD": d["dir"] = u[3]
        elif u[:3] == "MAX" and isint(n3): d["maxd"] = int(n3)
        elif u[:4] == "BNPW" and isint(u[4:]): d["warn"].append("BNPW (nested blink) not simulated")
        elif u[:3] == "BNP" and isint(n3): d["warn"].append("BNP (nested blink) not simulated")
        elif u[:3] == "BPW" and isint(n3): d["bpw"] = max(1, min(99, int(n3)))
        elif u[:3] == "BL#" and re.fullmatch(r"[0-9A-F]+", n3): d["bl"] = min(255, int(n3, 16))
        elif u[:1] == "E" and isint(u[1:]): d["ext"] = int(u[1:])
        elif u[:2] == "I#" and re.fullmatch(r"[0-9A-F]+", n2): d["inten"] = min(255, int(n2, 16))
        elif u[:1] == "I" and isint(u[1:]): d["inten"] = int(min(48, int(u[1:])) * 5.3125)
        elif u[:1] == "L" and isint(u[1:]): d["layer"] = int(u[1:])
        elif u[:1] == "W" and isint(u[1:]): d["wait"] = int(u[1:])
        elif u[:1] == "M" and isint(u[1:]): d["mind"] = int(u[1:])
        elif u[:1] == "F" and isint(u[1:]): d["fu"] = d["fd"] = int(u[1:])
        elif u[:2] == "FU" and isint(n2): d["fu"] = int(n2)
        elif u[:2] == "FD" and isint(n2): d["fd"] = int(n2)
        elif isint(u):
            if ints == 0:
                if d["blinkflag"] == -1: d["blink_ms"] = max(1, int(u)); d["dur"] = 0
                else: d["dur"] = max(1, int(u))
            elif ints == 1:
                if d["blinkflag"] != -1:  # '<total_ms> <count>' (no Blink keyword) = count flashes
                    cnt = max(1, int(u)); d["blinkflag"] = cnt
                    if d["dur"] > 0: d["blink_ms"] = max(1, d["dur"] // cnt); d["dur"] = 0
                else: d["warn"].append(f"'{p}' after 'Blink <ms>' is IGNORED by DOF; for N flashes write '<total_ms> <N>' without Blink")
            else: d["err"].append(f"more than 2 bare numbers ('{p}')")
            ints += 1
        elif re.fullmatch(r"@\w+@", p): d["vars"].append(p)  # Config Tool variable, expanded at Generate
        elif u.startswith("#"):
            if re.fullmatch(r"#[0-9A-F]{6,8}", u): d["color"] = u
            else: d["err"].append(f"bad hex color '{p}' (#rrggbb or #rrggbbaa)")
        elif len(u) > 2 and re.fullmatch(r"[A-Z_]+", u): d["color"] = u.lower()
        else:
            hint = ""
            if re.fullmatch(r"ASSMS\d+", u): hint = f" - DOF wants ASS{u[5:]}MS (the Builder writes ASSMS<n>, which DOF rejects)"
            elif re.fullmatch(r"BL\d+", u): hint = " - decimal BL<n> never parses in DOF; use BL#<hex>"
            elif re.fullmatch(r"[A-Z]\d+", u): hint = " - looks like a second trigger; triggers go first, joined with |"
            d["err"].append(f"unparseable token '{p}'{hint}")
    return d

def kind(d):
    if d["vars"]: return "variable"
    if d["shp"]: return "shape"
    if d["bitmap"]: return "bitmap"
    if d["plasma"]: return "plasma"
    if d["color"] is None: return "none"
    if d["dir"]: return "shift"
    if d["afden"] > 0: return "flicker"
    return "color"

def color_rgb(name, colors=COLORS):
    if not name: return None
    if name.startswith("#"):
        h = name[1:]; a = int(h[6:8], 16) if len(h) == 8 else 255
        return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)
    h = colors.get(name.lower())
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255) if h else None

def lint_string(s, colors=COLORS, shapes=None, label="", hw=CABINET["hw"], size=CABINET["size"]):
    layers = split_layers(s); out = []; nerr = 0; MW, MH = map(int, size.lower().split("x"))
    for i, raw in enumerate(layers, 1):
        d = parse(raw, colors); k = kind(d); E, W = list(d["err"]), list(d["warn"])
        if d["color"] and not d["color"].startswith("#") and d["color"] not in colors:
            (W if k in ("shape", "bitmap") else E).append(f"color '{d['color']}' not in palette -> " +
                ("ignored" if k in ("shape", "bitmap") else "DOF builds NO effect for this layer") +
                (f" - use {SUGGEST[d['color']].capitalize()}" if d["color"] in SUGGEST else ""))
        if d["color"] and d["color"].startswith("#"): W.append("hex color: fine in DOF; confirm the Config Tool keeps it")
        if d["color2"] and not d["color2"].startswith("#"):
            hx = colors.get(d["color2"]) or colors.get(SUGGEST.get(d["color2"], ""))
            E.append(f"APC{d['color2']}: DOF never looks up a color NAME after APC (Configurator.cs only parses hex) -> "
                     "second plasma color is PURE GREEN" + (f" - write APC#{hx[:6]}" if hx else " - write APC#RRGGBB")
                     + (" (#000000 = transparent black)" if hx and hx[:6] == "000000" else ""))
        if k == "variable": W.append(f"uses {' '.join(d['vars'])}: expanded by the Config Tool, not checked/previewed")
        if k == "none": E.append("no color on a matrix layer (and no shape/bitmap/plasma) -> nothing is drawn")
        if d["shp"] and shapes is not None and d["shp"] not in shapes: E.append(f"shape '{d['shp']}' not in your shapes file")
        if k == "shape":
            if d["dir"] or d["speed_set"]: W.append("SHP + AD/AS: shape layers never move in DOF (shape wins); motion ignored")
            if d["afden"]: W.append("SHP + AFDEN: sparkle ignored on shape layers")
        if k in ("bitmap", "plasma") and (d["dir"] or d["afden"]): W.append(f"{k} layer: AD/AS/AFDEN ignored")
        if k == "bitmap" and d["color"]: W.append("bitmap on an RGB matrix uses the GIF's own colors; color ignored")
        if k == "shift" and d["afden"]: W.append("AD + AFDEN: DOF builds a SHIFT effect; sparkle ignored (split into two layers)")
        if d["speed_set"] and not d["dir"] and k not in ("shape", "bitmap", "plasma"): W.append("AS/ASS without ADx: no motion")
        if d["inten"] is not None and d["color"]: W.append("I<n> is ignored when a color is given (dim with a darker color)")
        if k == "plasma":
            if d["apd"] < 28: W.append(f"APD{d['apd']}: DOF uses APD/28 (integer) -> 0 = flat color wash, no plasma pattern")
            elif d["apd"] < 56: W.append(f"APD{d['apd']}: radial term is 0 below APD56 -> simple stripes")
        if k == "flicker" and not (1 <= d["afden"] <= 99): W.append("AFDEN clamps to 1-99")
        if d["blinkflag"] == -1 and re.match(r"^[WSE]\d", d["trig"]) and not (d["mind"] or d["dur"]):
            W.append("Blink only runs while the trigger is on: fine for held switches, but a short pulse needs M<ms> (e.g. M1500)")
        t = d["trig"]
        if re.match(r"^[WS]\d", t) and d["fu"] > 150 and not (d["dur"] or d["mind"] or d["blinkflag"]):
            W.append(f"FU{d['fu']} on a short switch/solenoid pulse with no duration/M: may never reach full brightness")
        if k == "shift" and (t in ("ON", "1") or t.startswith("L")) and not d["blinkflag"]:
            W.append("shift on a held trigger just fills the area and stays; add Blink or a duration for moving bands")
        if d["al"] + d["aw"] > 100 or d["at"] + d["ah"] > 100: W.append("area runs past the edge; it is clipped")
        if k == "shape" and not d["color"]:
            W.append("SHP with no color: DOF paints the atlas pixels as they are, black included, so the whole area is opaque")
        rgb = color_rgb(d["color"], colors) if k in ("color", "shift", "flicker", "shape", "plasma") else None
        if hw and rgb and max(rgb[:3]) > 0:
            o = hw_rgb(rgb, hw); top = hw_out(255, hw)
            if max(o) <= max(2, top // 10): W.append(f"at Brightness {hw} {d['color'].capitalize()} outputs {o} of max {top}: "
                                     + ("INVISIBLE" if max(o) == 0 else "barely visible") + " - use a brighter color")
        nerr += bool(E)
        out.append((i, raw, k, d, E, W))
    # same L + overlapping pixels: DOF writes (not blends) into one layer array, so the last write wins
    # and an effect that ends clears its whole area in that layer, even under another effect that is still on
    seen = {}
    for i, raw, k, d, E, W in out:
        if E or d["vars"]: continue
        lay = d["layer"] if d["layer"] is not None else i  # DOF default L = position in the string
        l, t, r, b = area(d, MW, MH)
        for j, (l2, t2, r2, b2) in seen.get(lay, []):
            if l <= r2 and l2 <= r and t <= b2 and t2 <= b:
                W.append(f"shares L{lay} with #{j} on overlapping pixels: if both can be on at once, the last write "
                         "wins and the one that ends blanks the area (DOF writes, not blends, in a layer) - use its own L"); break
        seen.setdefault(lay, []).append((i, (l, t, r, b)))
    # layer map
    for i, raw, k, d, E, W in out:
        lay = d["layer"] if d["layer"] is not None else i
        tag = ("WRONG" if all(e.startswith("APC") for e in E) else "DROPPED") if E else k
        print(f"{label}#{i:<3} L{lay:<4} {d['trig']:<10} {tag:<8} {raw}")
        for e in E: print(f"      ERROR: {e}")
        for w in W: print(f"      warn:  {w}")
    print(f"{label}{len(out)} layers, {nerr} would be dropped by DOF")
    return nerr

def load_ini_colors(path):
    cols, on = {}, False
    for line in open(path, encoding="utf-8", errors="ignore"):
        line = line.strip()
        if line.lower() == "[colors dof]": on = True; continue
        if on and line.startswith("["): break
        if on and "=" in line:
            n, v = line.split("=", 1); v = v.strip().lstrip("#")
            if len(v) >= 6: cols[n.strip().lower()] = v[:6].upper()
    return cols or COLORS

def load_shapes(path):
    import xml.etree.ElementTree as ET
    shapes = {}
    for el in ET.parse(path).getroot().iter():
        if el.tag in ("Shape", "ShapeAnimated"):
            g = {c.tag.lower(): (c.text or "").strip() for c in el}
            if g.get("name"): shapes[g["name"].lower()] = g
    return shapes

# ---------------------------------------------------------------- JSON
def toy_cat(n):
    l = n.lower()
    for k, v in (("mx", "mx"), ("rgb", "rgb"), ("flasher", "flasher"), ("bumper", "bumper"), ("strobe", "strobe"), ("beacon", "strobe")):
        if re.search(r"\b" + k + r"\b" if k in ("mx", "rgb") else k, l): return v
    return "solenoid" if re.search("knocker|shaker|gear|sling|fan|bell|topper|chime", l) else "other"

def cmd_inspect(a):
    j = json.load(open(a.json, encoding="utf-8"))
    print(f"table: {j.get('table')}  rom: {j.get('rom')}  aliases: {j.get('rom_aliases','')}")
    xref = {}
    for tid, e in sorted(j["config"].items(), key=lambda kv: int(re.sub(r'\D', '', kv[0]) or 0)):
        u = (e.get("user") or "").strip(); pub = (e.get("public") or "").strip()
        lay = split_layers(u); trigs = []
        for r in lay:
            t = parse(r)["trig"]
            if t not in trigs: trigs.append(t)
            for x in t.split("|"): xref.setdefault(x, set()).add(e.get("toy", tid))
        mod = " *modded" if "public" in e and u != pub else ""
        print(f"P:{tid:<4} {e.get('toy',''):<26} [{toy_cat(e.get('toy',''))}] {len(lay):>3} layers{mod}  {' '.join(trigs)[:110]}")
    print("\ntrigger -> toys (infer what each switch/solenoid/event is):")
    for t in sorted(xref, key=lambda x: (x[:1], int(re.sub(r'\D', '', x) or 0))):
        print(f"  {t:<8} {', '.join(sorted(xref[t]))}")

def cmd_set(a):
    j = json.load(open(a.json, encoding="utf-8")); key = str(a.toy)
    if not key.isdigit():
        key = next((k for k, v in j["config"].items() if v.get("toy", "").lower() == key.lower()),
                   next((str(i) for i, n in TOYS.items() if n.lower() == key.lower()), None)) or sys.exit(f"unknown toy {a.toy}")
    new = split_layers(open(a.file, encoding="utf-8").read().replace("\n", "/"))
    bad = sum(1 for r in new if parse(r)["err"])
    if bad and not a.force: sys.exit(f"{bad} new layer(s) fail DOF parsing; run lint (or --force)")
    e = j["config"].get(key)
    if e is None:
        e = {"toy": TOYS.get(int(key), f"Toy {key}"), "user": ""}
        if any("public" in v for v in j["config"].values()): e["public"] = ""
        j["config"][key] = e
    old = split_layers(e.get("user") or "")
    if a.mode == "replace": old = []
    elif a.mode == "replace-triggers":
        nt = {parse(r)["trig"] for r in new}; old = [r for r in old if parse(r)["trig"] not in nt]
    e["user"] = "/".join(old + new)
    json.dump(j, open(a.out, "w", encoding="utf-8"), indent=4)
    print(f"P:{key} {e['toy']}: {len(old)} kept + {len(new)} new = {len(old)+len(new)} layers -> {a.out}")

def pct_span(p0, p1, N):
    """Pixel range p0..p1 (inclusive) on an N-pixel axis -> (start%, size%) that DOF maps back exactly.
    DOF: first = floor(N*A/100), last = floor(N*(A+S)/100), clamped to N-1 (MatrixEffectBase.cs)."""
    A = -(-100 * p0 // N); E = 100 if p1 >= N - 1 else -(-100 * p1 // N)
    while A < 100 and N * A // 100 < p0: A += 1
    ok = N * A // 100 == p0 and min(N - 1, N * E // 100) == p1
    return A, max(0, E - A), ok

def px_area(x0, x1, y0, y1, W, H):
    al, aw, ok1 = pct_span(x0, x1, W); at, ah, ok2 = pct_span(y0, y1, H)
    return f"AL{al} AW{aw} AT{at} AH{ah}", ok1 and ok2

def cmd_px(a):
    W, H = map(int, a.size.lower().split("x"))
    def rng(s, N):
        x = [int(v) for v in s.split("-")]; return (x[0], x[-1]) if 0 <= x[0] <= x[-1] < N else sys.exit(f"bad range {s} for {N} px")
    boxes = []
    if a.cols or a.rows:
        nc, nr = a.cols or 1, a.rows or 1
        for r in range(nr):
            for c in range(nc): boxes.append((c * W // nc, (c + 1) * W // nc - 1, r * H // nr, (r + 1) * H // nr - 1))
    else:
        x0, x1 = rng(a.xr, W); y0, y1 = rng(a.yr, H) if a.yr else (0, H - 1); boxes.append((x0, x1, y0, y1))
    for x0, x1, y0, y1 in boxes:
        s, ok = px_area(x0, x1, y0, y1, W, H)
        print(f"x {x0:>3}-{x1:<3} y {y0:>2}-{y1:<2} ({x1-x0+1}x{y1-y0+1} px)  {s}" + ("" if ok else "   (not exactly addressable: nearest)"))

def cmd_hw(a):
    names = [n.lower() for n in a.colors] or list(COLORS)
    top = hw_out(255, a.hw); print(f"Brightness {a.hw}: output = SwissLizards[v] x {(a.hw/100)**2.2:.4f} -> 0..{top} per channel "
          f"({top + 1} steps); input below {min(v for v in range(256) if hw_out(v, a.hw)) if top else 256} is OFF")
    rows = [(n, color_rgb(n)) for n in names]
    for n, c in sorted(rows, key=lambda r: -sum(hw_rgb(r[1], a.hw)) if r[1] else 0):
        if not c: print(f"  {n:<22} unknown color"); continue
        o = hw_rgb(c, a.hw); lost = "".join("RGB"[q] for q in range(3) if c[q] and not o[q])
        print(f"  {n.capitalize():<22} #{COLORS.get(n, '')} -> {o}" + (f"  loses {lost}" if lost else ""))

def cmd_text(a):
    """Pixel-exact text from the user's glyph shapes: integer scale, every glyph on whole pixels, crisp on the 96x16.
    'A|B' = two lines. Picks the tallest fit: LetterLarge (7x8 bold) or Letter (7x7 thin), x1..x4; digits SHPNumber,
    punctuation by name. Overlapping cells get different L (DOF overwrites inside one layer)."""
    W, H = map(int, a.size.lower().split("x"))
    lines = a.text.upper().split("|")
    def items(ln, small):
        out = []
        for ch in ln:
            if ch == " ": out.append((None, 3, 0)); continue
            if ch.isalpha(): name = ("Letter" if small else "LetterLarge") + ch
            elif ch.isdigit(): name = "Number" + ch
            elif ch in PUNCT: name = PUNCT[ch]
            else: sys.exit(f"no shape for '{ch}'")
            g = GLYPHS[name.lower()]; out.append((name, glyph_width(g), len(g)))
        return out
    def layout(L, s, gap, lgap):
        res = []
        for its in L:
            x, cells = 0, []
            for name, w, h in its:
                if name: cells.append((name, x, h))
                x += w * s + (gap if name else 0)
            res.append((cells, max([cx + 7 * s for _, cx, _ in cells] or [0]), max([h for _, _, h in cells] or [7]) * s))
        return res, sum(r[2] for r in res) + (len(L) - 1) * lgap
    cands = []
    for small in ([True] if a.small else [False] if a.large else [False, True]):
        L = [items(ln, small) for ln in lines]
        for s in ([a.scale] if a.scale else [4, 3, 2, 1]):
            for gap in ([a.gap] if a.gap is not None else [s, 1]):
                for lgap in ([max(1, s // 2), 0] if len(lines) > 1 else [0]):
                    res, th = layout(L, s, gap, lgap)
                    if all(lw <= W for _, lw, _ in res) and th <= H:
                        cands.append((max(r[2] for r in res), not small, gap, lgap, s, small, res, th))
    if not cands: sys.exit("does not fit even at 1x: split into lines with '|', or scroll words with W delays")
    _, _, gap, lgap, s, small, res, th = max(cands, key=lambda c: c[:4])
    y = a.top if a.top is not None else (H - th) // 2; out, placed = [], []
    for cells, lw, lh in res:
        x0 = a.x if a.x is not None else (W - lw) // 2
        for name, cx, h in cells:
            X, Y = x0 + cx, y + (lh - h * s)  # bottom-align 7-row glyphs with 8-row letters
            box = (X, X + 7 * s - 1, Y, Y + h * s - 1)
            k = 0
            while any(b[4] == k and box[0] <= b[1] and b[0] <= box[1] and box[2] <= b[3] and b[2] <= box[3] for b in placed): k += 1
            placed.append(box + (k,))
            ar, ok = px_area(*box, W, H)
            out.append(f"{a.trigger} {a.color} {a.extra} {ar} SHP{name} L{a.layer + k}".replace("  ", " ")
                       + ("" if ok else "  # not pixel-exact"))
        y += lh + lgap
    print(f"# {'Letter' if small else 'LetterLarge'} {s}x, {gap} px gap, {len(lines)} line(s), {th} px tall, "
          f"L{a.layer}-L{a.layer + max(p[4] for p in placed)}", file=sys.stderr)
    print("\n".join(out) if a.lines else "/".join(out))

def ini_rows(path):
    """the user's DirectOutputConfig30.ini -> header outputs and {rom: {toyname: string}}.
    DOF rule: a column holding RGB settings uses 3 outputs, a '0' column uses 1."""
    txt = open(path, encoding="utf-8", errors="ignore").read().replace("\r", "")
    body = txt.split("[Config DOF]", 1)[1].strip().split("\n")
    hdr = [h.strip('"') for h in body[0].lstrip("# ").split(",")][1:]
    names = {i + 1: h for i, h in enumerate(hdr) if h}
    def csv(l):
        out, dep, cur = [], 0, ""
        for ch in l:
            dep += (ch == "(") - (ch == ")")
            if ch == "," and dep <= 0: out.append(cur); cur = ""; dep = 0
            else: cur += ch
        return out + [cur]
    rows = {}
    for l in body[1:]:
        if not l.strip() or l.startswith(("#", "[")): continue
        c = csv(l); o = 1; rows[c[0].strip().lower()] = r = {}
        for v in c[1:]:
            v = v.strip()
            if v in ("0", ""): o += 1; continue
            r[names.get(o, f"output{o}")] = v; o += 3
    return names, rows

def cmd_ini(a):
    names, rows = ini_rows(a.ini)
    print("outputs:", ", ".join(f"{k}-{k+2}={v}" for k, v in names.items()))
    if a.empty:
        miss = sorted(r for r, m in rows.items() if a.empty not in m)
        print(f"{len(miss)} of {len(rows)} ROMs have nothing on {a.empty}" + (":" if a.list else " (add --list to print them)"))
        if a.list: print(" ".join(miss))
    for rom in a.rom:
        m = rows.get(rom.lower())
        print(f"\n== {rom}: " + ("not in this INI" if m is None else "") )
        for k, v in (m or {}).items():
            ls = sorted({(parse(r)["layer"] if parse(r)["layer"] is not None else i) for i, r in enumerate(split_layers(v), 1)})
            print(f"  [{k}] {v}\n      layers used: {' '.join(f'L{x}' for x in ls)}")

def cmd_rom(a):
    import xml.etree.ElementTree as ET
    q = a.name.lower()
    for m in ET.parse(a.xml).getroot().iter("Mapping"):
        t, r = (m.findtext("TableName") or "").strip(), (m.findtext("RomName") or "").strip()
        if q in t.lower() or q == r.lower(): print(f"{t:<55} -> {r}")

# ---------------------------------------------------------------- PREVIEW
DT = 10  # ms per simulation tick
# Glyphs copied pixel-for-pixel from the user's DirectOutputShapes.png: one hex byte per row, bit6 = left column.
# Cells are 7 wide, glyphs left-aligned (I is 2 wide, M/W/N/G 7). LetterLarge = 7x8 bold; Letter, Number, punctuation = 7x7.
# NumberLarge*/<punct>Large exist in their file but are identical to the plain ones.
_GL = {"letterlarge": ("ABCDEFGHIJKLMNOPQRSTUVWXYZ", 8, """183c66667e666666786666786666667c1c3660606060361c786c666666666c787c6060786060607c7e606078606060601e3360606763331f
6666667e666666666060606060606060060606060666663c66666c78786c6666606060606060607e63777f7f6b63636363737b6f67636363
3c6666666666663c7c66667c606060603c666666666e3c0e7c66667c6c6666663c6660381c06663c7e181818181818186666666666667e3e
6666666666663c18636363636b7f776366663c18183c66666666663c181818187e060c181830607e"""),
       "letter": ("ABCDEFGHIJKLMNOPQRSTUVWXYZ", 7, """3844447c44444478444478444478384440404044387048444444487078404070404078784040704040403c40404c4444384444447c444444
40404040404040080808080848304448506050484440404040404078446c5454444444444464544c44443844444444443870484870404040
3844444444483478444478504844384440380444387c10101010101044444444444438444444282828104141412a2a141444442810284444
444428281010107c04081020407c"""),
       "number": ("0123456789", 7, """38444444444438103050101010103048081020407830480810084830040c1424447e047c407804044438384040784444387c040408081010
384444384444383844443c040438""")}
GLYPHS = {}
for _f, (_cs, _h, _hex) in _GL.items():
    _hex = _hex.replace("\n", "")
    for _k, _c in enumerate(_cs): GLYPHS[_f + _c.lower()] = [int(_hex[(_k * _h + r) * 2:(_k * _h + r) * 2 + 2], 16) for r in range(_h)]
for _p in """Exclamation:60606060600060 QuestionMark:38440408100010 Period:00000000000040 Comma:00000000004040 Colon:00000040000040 Plus:0010107c101000 Minus:0000007c000000 Equals:00007800780000 ForwardSlash:01020408102040 Apostrophe:40400000000000 Percent:01220408102240 AtSymbol:1e214d5351510e""".split():
    _n, _hx = _p.split(":"); GLYPHS[_n.lower()] = [int(_hx[r * 2:r * 2 + 2], 16) for r in range(7)]
for _n in list(GLYPHS):
    if _n.startswith("number") or not _n.startswith("letter"): GLYPHS.setdefault(_n.replace("number", "numberlarge") if _n.startswith("number") else _n + "large", GLYPHS[_n])
PUNCT = {"!": "Exclamation", "?": "QuestionMark", ".": "Period", ",": "Comma", ":": "Colon", "+": "Plus", "-": "Minus",
         "=": "Equals", "/": "ForwardSlash", "'": "Apostrophe", "%": "Percent", "@": "AtSymbol"}
def glyph_width(rows): m = 0; [m := m | r for r in rows]; return max((x + 1 for x in range(7) if m >> (6 - x) & 1), default=0)

def chain(d, trig_on):
    """DOF wrapper chain: FullRange>Invert>Delay>Extend>Min>Max>Duration>Blink>Fade -> base. Returns 0..255 per tick."""
    n = len(trig_on); v = [255 if x else 0 for x in trig_on]
    if d["invert"]: v = [255 - x for x in v]
    w = d["wait"] // DT; v = [0] * w + v[:n - w] if w else v
    if d["ext"]:
        e = d["ext"] // DT; last = -10**9; o = []
        for i in range(n):
            if v[i]: last = i
            o.append(255 if v[i] or i - last <= e else 0)
        v = o
    if d["mind"]:
        m = d["mind"] // DT; start = None; o = []
        for i in range(n):
            if v[i] and (i == 0 or not v[i - 1]): start = i
            o.append(255 if v[i] or (start is not None and i - start < m) else 0)
        v = o
    if d["maxd"]:
        m = d["maxd"] // DT; start = None; o = []
        for i in range(n):
            if v[i] and (i == 0 or not v[i - 1]): start = i
            o.append(255 if v[i] and i - start < m else 0)
        v = o
    blinking = d["blinkflag"] != 0
    dur = d["dur"] or (((d["blinkflag"] * 2 - 1) * d["blink_ms"] // 2 + 1) if d["blinkflag"] > 0 else 0)
    if dur:
        m = dur // DT; start = None; o = []
        for i in range(n):
            if v[i] and (i == 0 or not v[i - 1]): start = i
            o.append(255 if start is not None and i - start < m else 0)
        v = o
    if blinking:
        on = max(1, d["blink_ms"] * d["bpw"] // 100 // DT); off = max(1, d["blink_ms"] * (100 - d["bpw"]) // 100 // DT)
        start = None; o = []
        for i in range(n):
            if v[i] and (i == 0 or not v[i - 1]): start = i
            o.append((255 if (i - start) % (on + off) < on else d["bl"]) if v[i] else 0)
        v = o
    if d["fu"] or d["fd"]:
        cur, tgt, step, o = 0.0, 0, 0.0, []
        for i in range(n):
            if v[i] != tgt:
                tgt = v[i]; du = d["fu"] if cur < tgt else d["fd"]; steps = int(du / 30) if du > 0 else 0
                step = (tgt - cur) / steps if steps else (tgt - cur)
            if i % 3 == 0 and cur != tgt:
                cur += step
                if (step > 0 and cur > tgt) or (step < 0 and cur < tgt): cur = tgt
            o.append(int(cur))
        v = o
    return v

def area(d, W, H):
    l = min(W - 1, int(W / 100 * d["al"])); t = min(H - 1, int(H / 100 * d["at"]))
    r = min(W - 1, int(W / 100 * min(100, d["al"] + d["aw"]))); b = min(H - 1, int(H / 100 * min(100, d["at"] + d["ah"])))
    return l, t, r, b

def render(layers_src, W, H, fires, latch, total, shapes=None, atlas=None, gif=None, with_on=True, seed=7):
    random.seed(seed); n = total // DT
    rows = []
    for i, raw in enumerate(split_layers(layers_src), 1):
        d = parse(raw)
        if d["err"] or d["vars"]: continue
        trs = d["trig"].split("|")
        on = [False] * n
        if d["fixed_on"]: on = [with_on] * n
        for t in trs:
            if t in latch: on = [True] * n
            for (ft, st, ln) in fires:
                if ft == t:
                    for k in range(st // DT, min(n, (st + ln) // DT)): on[k] = True
        if not any(on): continue
        v = chain(d, on); ons, last = [], 0
        for t_, x in enumerate(v):  # tick when this layer last switched on (animations restart there)
            if x and (t_ == 0 or not v[t_ - 1]): last = t_
            ons.append(last)
        rows.append((d["layer"] if d["layer"] is not None else i, i, d, v, ons))
    rows.sort(key=lambda r: (r[0], r[1]))
    frames = []; state = {}
    for fi in range(0, n, 3):  # 30 ms frames
        img = [[(0.0, 0.0, 0.0)] * W for _ in range(H)]
        for lay, idx, d, v, ons in rows:
            age = (fi - ons[fi]) * DT
            k = kind(d); l, t, r, b = area(d, W, H); aw, ah = r - l + 1, b - t + 1
            col = color_rgb(d["color"]) or (255, 255, 255, 255)
            px = {}
            if k == "color":
                if v[fi]:
                    for y in range(t, b + 1):
                        for x in range(l, r + 1): px[(x, y)] = (col, v[fi] / 255 * col[3] / 255)
            elif k == "shift":
                N = aw if d["dir"] in "LR" else ah; sp = N * d["speed"] / 100 / 1000  # elements per ms
                for e in range(N):
                    ti = fi - int(e / sp / DT) if sp > 0 else -1
                    val = v[ti] if ti >= 0 else 0
                    if not val: continue
                    a = val / 255 * col[3] / 255
                    if d["dir"] == "R": cells = [(l + e, y) for y in range(t, b + 1)]
                    elif d["dir"] == "L": cells = [(r - e, y) for y in range(t, b + 1)]
                    elif d["dir"] == "D": cells = [(x, t + e) for x in range(l, r + 1)]
                    else: cells = [(x, b - e) for x in range(l, r + 1)]
                    for c in cells: px[c] = (col, a)
            elif k == "flicker":
                st = state.setdefault(idx, [])
                cells = [(x, y) for y in range(t, b + 1) for x in range(l, r + 1)]
                now = fi * DT; st[:] = [o for o in st if o[1] > now]
                if v[fi]:
                    want = max(1, len(cells) * min(99, d["afden"]) // 100)
                    mn = d["afmin"] or 60; mx = max(mn, d["afmax"] or 150)
                    while len(st) < want: st.append((random.choice(cells), now + random.randint(mn, mx), now))
                    for c, end, beg in st:
                        a = 1.0
                        if d["affade"]: a = min(1, (now - beg) / d["affade"], (end - now) / d["affade"])
                        px[c] = (col, max(0, a) * v[fi] / 255)
            elif k == "plasma":
                if v[fi]:
                    tm = state.get(idx, 0.0) + d["aps"] / 2000; state[idx] = tm
                    c2 = (color_rgb(d["color2"]) if (d["color2"] or "").startswith("#") else None) or (0, 255, 0, 255)
                    c1 = color_rgb(d["color"]) or (255, 0, 0, 255)
                    if d["color2"] and d["color2"].startswith("#") and len(d["color2"]) == 7 and d["color2"][1:] == "000000": c2 = (0, 0, 0, 0)
                    S = 1 / max(aw, ah); den = d["apd"] // 28; den2 = d["apd"] // 56
                    for X in range(aw):
                        xx = S * X; w1 = math.sin(xx * math.pi * den + tm); w2 = xx * math.sin(tm / 2.567)
                        for Y in range(ah):
                            yy = S * Y; V = w1 + math.sin(math.pi * den * (w2 + yy * math.cos(tm)) + tm)
                            cx = xx + .5 * math.sin(tm / 1.1767); cy = yy + .5 * math.cos(tm / 1.833371)
                            V += math.sin(math.sqrt((math.pi * den2) ** 2 * (cx * cx + cy * cy) + 1) + tm)
                            V = max(0, min(1, (V + 3) / 6)); bv = (math.sin(V * math.pi * 2 + tm) + 1) / 2
                            c = tuple(int(bv * c1[q] + (1 - bv) * c2[q]) for q in range(3)) + (255,)
                            ba = (bv * c1[3] + (1 - bv) * c2[3]) / 255
                            px[(l + X, t + Y)] = (c, ba * V * v[fi] / 255)
                else: state[idx] = 0.0
            elif k == "shape" and v[fi]:
                mask = shape_mask(d["shp"], aw, ah, age, shapes, atlas, bool(d["color"]))
                for (X, Y), lum in mask.items():
                    c = col if d["color"] else lum[1]
                    px[(l + X, t + Y)] = (c, lum[0] * v[fi] / 255)
            elif k == "bitmap" and v[fi] and gif is not None:
                for (X, Y), c in bitmap_px(d, gif, aw, ah, age).items(): px[(l + X, t + Y)] = (c, v[fi] / 255)
            for (x, y), (c, a) in px.items():
                if 0 <= x < W and 0 <= y < H and a > 0:
                    o = img[y][x]; img[y][x] = tuple(o[q] * (1 - a) + c[q] * a for q in range(3))
        frames.append(img)
    return frames

def shape_mask(name, aw, ah, ms, shapes, atlas, colored=True):
    """-> {(x, y): (alpha, rgba)} as DOF draws it. With a color (RGBAMatrixColorScaleShapeEffect): alpha = mean(R,G,B)/255,
    so black is transparent. Without one (RGBAMatrixBitmapEffect): atlas pixels as they are, black included (opaque).
    Scaling = BlendPixels (area average), so integer scales stay crisp."""
    from PIL import Image
    crop = None
    if shapes and atlas is not None and name in shapes:
        g = shapes[name]; bl, bt = int(g.get("bitmapleft", 0)), int(g.get("bitmaptop", 0))
        bw, bh = int(g.get("bitmapwidth", 8)), int(g.get("bitmapheight", 8))
        cnt = int(g.get("animationframecount") or g.get("animationstepcount") or 1); fd = int(g.get("animationframedurationms", 30) or 30)
        step = int(g.get("animationstepsize", bw) or bw); dr = (g.get("animationstepdirection") or "R")[:1].upper()
        f = (ms // fd) % cnt if cnt > 1 else 0
        if dr == "D": bt += f * step
        else: bl += f * step
        crop = atlas.crop((bl, bt, bl + bw, bt + bh))
    elif name in GLYPHS:
        rows = GLYPHS[name]; crop = Image.new("RGBA", (7, len(rows)), (0, 0, 0, 255))
        for Y, v in enumerate(rows):
            for X in range(7):
                if v >> (6 - X) & 1: crop.putpixel((X, Y), (255, 255, 255, 255))
    out = {}
    if crop is not None:
        crop = crop.resize((aw, ah), Image.BOX)
        for Y in range(ah):
            for X in range(aw):
                p = crop.getpixel((X, Y))
                if colored:
                    lum = sum(p[:3]) / 765
                    if lum > 0.004: out[(X, Y)] = (lum, (255, 255, 255, 255))
                else: out[(X, Y)] = ((p[3] if len(p) > 3 else 255) / 255, tuple(p[:3]) + (255,))
        return out
    for X in range(aw):  # unknown shape: outline box placeholder
        out[(X, 0)] = out[(X, ah - 1)] = (0.6, (255, 255, 255, 255))
    for Y in range(ah): out[(0, Y)] = out[(aw - 1, Y)] = (0.6, (255, 255, 255, 255))
    return out

def bitmap_px(d, gif, aw, ah, ms):
    from PIL import ImageSequence
    frames = gif["frames"]; f = d["abf"]; l, t = d["abl"], d["abt"]
    if d["aac"] > 1:
        step = (ms // d["aaf_ms"]); step = min(step, d["aac"] - 1) if d["aab"] == "O" else step % d["aac"]
        if d["aad"] == "F": f += step * d["aas"]
        elif d["aad"] == "R": l += step * d["aas"]
        else: t += step * d["aas"]
    im = frames[min(f, len(frames) - 1)]
    w = d["abw"] if d["abw"] > 0 else im.width - l; h = d["abh"] if d["abh"] > 0 else im.height - t
    crop = im.crop((l, t, l + w, t + h)).resize((aw, ah))
    return {(X, Y): crop.getpixel((X, Y))[:3] + (255,) for Y in range(ah) for X in range(aw) if max(crop.getpixel((X, Y))[:3]) > 8}

def save(frames, W, H, out, sheet, scale=6, hw=0):
    """hw=Brightness%: show what the LEDs emit (curve x brightness, truncated), as perceived relative to the matrix's
    own maximum (out/max ** 1/2.2 on screen). hw=0 shows the raw blended values."""
    from PIL import Image, ImageDraw
    top = hw_out(255, hw) if hw else 255
    lut = [int(255 * (hw_out(v, hw) / top) ** (1 / 2.2)) if hw and top else v for v in range(256)]
    def draw(img):
        im = Image.new("RGB", (W * scale, H * scale), (8, 8, 8)); dr = ImageDraw.Draw(im)
        for y in range(H):
            for x in range(W):
                c = tuple(lut[int(max(0, min(255, q)))] for q in img[y][x]); c = c if max(c) > 3 else (24, 24, 24)
                dr.ellipse((x * scale + 1, y * scale + 1, x * scale + scale - 1, y * scale + scale - 1), fill=c)
        return im
    ims = [draw(f) for f in frames]
    if out: ims[0].save(out, save_all=True, append_images=ims[1:], duration=30, loop=0)
    if sheet:
        pick = ims[::max(1, len(ims) // 12)][:12]; cols = 3; rws = (len(pick) + cols - 1) // cols
        sh = Image.new("RGB", (cols * (W * scale + 10), rws * (H * scale + 24)), (40, 40, 40)); dr = ImageDraw.Draw(sh)
        step = max(1, len(ims) // 12)
        for i, im in enumerate(pick):
            x, y = (i % cols) * (W * scale + 10), (i // cols) * (H * scale + 24)
            sh.paste(im, (x, y + 18)); dr.text((x + 2, y + 2), f"t={i * step * 30} ms" + (f"  (cabinet view, Brightness {hw})" if hw and i == 0 else ""), fill=(255, 255, 0))
        sh.save(sheet)

def main():
    ap = argparse.ArgumentParser(); sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("lint"); p.add_argument("src"); p.add_argument("--toy"); p.add_argument("--ini"); p.add_argument("--shapes")
    p.add_argument("--hw", type=int, default=CABINET["hw"]); p.add_argument("--size", default=CABINET["size"])
    p = sp.add_parser("inspect"); p.add_argument("json")
    p = sp.add_parser("set"); p.add_argument("json"); p.add_argument("--toy", default=CABINET["toy"]); p.add_argument("--file", required=True)
    p.add_argument("--mode", default="append", choices=["append", "replace", "replace-triggers"]); p.add_argument("-o", "--out", required=True)
    p.add_argument("--force", action="store_true")
    p = sp.add_parser("text"); p.add_argument("text"); p.add_argument("--trigger", required=True); p.add_argument("--color", default="White")
    p.add_argument("--size", default=CABINET["size"]); p.add_argument("--small", action="store_true"); p.add_argument("--large", action="store_true"); p.add_argument("--scale", type=int)
    p.add_argument("--gap", type=int, help="px between glyphs (default = scale, tightened to 1 if needed)")
    p.add_argument("--top", type=int, help="top pixel row (default centred)"); p.add_argument("--x", type=int, help="left pixel (default centred)")
    p.add_argument("--layer", type=int, default=90); p.add_argument("--extra", default=""); p.add_argument("--lines", action="store_true")
    p = sp.add_parser("px"); p.add_argument("xr", nargs="?", default="0-95"); p.add_argument("yr", nargs="?")
    p.add_argument("--size", default=CABINET["size"]); p.add_argument("--cols", type=int); p.add_argument("--rows", type=int)
    p = sp.add_parser("hw"); p.add_argument("colors", nargs="*"); p.add_argument("--hw", type=int, default=CABINET["hw"])
    p = sp.add_parser("ini"); p.add_argument("ini"); p.add_argument("rom", nargs="*"); p.add_argument("--empty"); p.add_argument("--list", action="store_true")
    p = sp.add_parser("rom"); p.add_argument("xml"); p.add_argument("name")
    p = sp.add_parser("preview"); p.add_argument("src"); p.add_argument("--size", default=CABINET["size"]); p.add_argument("--fire", action="append", default=[])
    p.add_argument("--latch", action="append", default=[]); p.add_argument("--ms", type=int, default=3000); p.add_argument("--no-on", action="store_true")
    p.add_argument("--shapes"); p.add_argument("--atlas"); p.add_argument("--gif"); p.add_argument("-o", "--out"); p.add_argument("--sheet")
    p.add_argument("--scale", type=int, default=6); p.add_argument("--hw", type=int, default=CABINET["hw"], help="Brightness %%; 0 = raw view")
    a = ap.parse_args()
    if a.cmd == "inspect": return cmd_inspect(a)
    if a.cmd == "set": return cmd_set(a)
    if a.cmd == "text": return cmd_text(a)
    if a.cmd == "ini": return cmd_ini(a)
    if a.cmd == "rom": return cmd_rom(a)
    if a.cmd == "px": return cmd_px(a)
    if a.cmd == "hw": return cmd_hw(a)
    src = a.src
    try: src = open(a.src, encoding="utf-8").read()
    except OSError: pass
    if a.cmd == "lint":
        colors = load_ini_colors(a.ini) if a.ini else COLORS
        shapes = set(load_shapes(a.shapes)) if a.shapes else None
        if src.lstrip().startswith("{"):
            j = json.loads(src); bad = 0
            for tid, e in j["config"].items():
                if (a.toy and tid != str(a.toy)) or (not a.toy and toy_cat(e.get("toy", "")) != "mx"): continue
                print(f"== P:{tid} {e.get('toy')}"); bad += lint_string(e.get("user") or "", colors, shapes, "", a.hw, a.size)
            sys.exit(1 if bad else 0)
        sys.exit(1 if lint_string(src.replace("\n", "/"), colors, shapes, "", a.hw, a.size) else 0)
    W, H = map(int, a.size.lower().split("x")); fires = []
    for f in a.fire:
        m = re.fullmatch(r"([^@:]+)(?:@(\d+))?(?::(\d+))?", f.strip())
        fires.append((m.group(1).upper(), int(m.group(2) or 0), int(m.group(3) or 100)))
    shapes = load_shapes(a.shapes) if a.shapes else None
    atlas = None; gif = None
    if a.atlas:
        from PIL import Image; atlas = Image.open(a.atlas).convert("RGBA")
    if a.gif:
        from PIL import Image, ImageSequence
        gif = {"frames": [fr.convert("RGB") for fr in ImageSequence.Iterator(Image.open(a.gif))]}
    frames = render(src.replace("\n", "/"), W, H, fires, [x.upper() for x in a.latch], a.ms, shapes, atlas, gif, not a.no_on)
    save(frames, W, H, a.out, a.sheet, a.scale, a.hw)
    print(f"{len(frames)} frames @30ms, {W}x{H} -> {a.out or ''} {a.sheet or ''}")

if __name__ == "__main__":
    main()
