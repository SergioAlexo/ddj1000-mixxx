// Self-test for the DDJ-1000 jog-display library in the Mixxx mapping
// (res/controllers/Pioneer-DDJ-1000-jog-lib.js). No hardware needed.
//
//   node tools/test_jog_lib.js [path/to/Pioneer-DDJ-1000-jog-lib.js]
//
// Default path: ../mixxx-fork/res/controllers/ next to this repo.
"use strict";
var fs = require("fs");
var path = require("path");
var vm = require("vm");

var libPath = process.argv[2] ||
    path.join(__dirname, "..", "..", "mixxx-fork", "res", "controllers", "Pioneer-DDJ-1000-jog-lib.js");
var sandbox = {};
vm.runInNewContext(fs.readFileSync(libPath, "utf8") + "\nthis.DDJ1000Jog = DDJ1000Jog;", sandbox, {filename: libPath});
var DDJ1000Jog = sandbox.DDJ1000Jog;

// k = FNV1a(~"PioneerD"): recomputed here to show it is no magic number.
function kConst() {
    var s = "PioneerD".split("").map(function(ch) {
        return (~ch.charCodeAt(0)) & 0xff;
    });
    return DDJ1000Jog.fnv1a(s);
}

var J = DDJ1000Jog;
var assert = function(c, m) {
    if (!c) {
        throw new Error("FAIL: " + m);
    }
};
assert(kConst() === J.K, "k recompute (" + kConst().toString(16) + ")");
// Handshake values must match stage4/ddj_cert.py byte-for-byte.
var hc = [1, 2, 3, 4, 5, 6, 7, 8];
var r = 0x11223344;
var hex = function(a) {
    return a.map(function(b) {
        return ("0" + (b & 0xff).toString(16)).slice(-2);
    }).join("");
};
assert((J.predictUnitAnswer(hc, r) >>> 0) === 0x065e44e6, "predict vs python");
assert((J.hostAnswer(r) >>> 0) === 0xe6558896, "hostAnswer vs python");
var m12 = J.buildMsg12(hc);
assert(hex(m12) === "f00040050000020000122a010b50696f6e656572444a020b72656b6f7264626" +
    "f78031200010002000300040005000600070008f7", "0x12 vs python");
var m14 = J.buildMsg14(r);
assert(hex(m14) === "f000400500000200001438010b50696f6e656572444a020b72656b6f7264626" +
    "f78040a0e06050508080906051608070a00080e0e0a0c00090003040706000b0900f7", "0x14 vs python");
// parse13 inverse of the encoding.
var fake13 = [0xf0, 0x00, 0x40, 0x05, 0x00, 0x00, 0x02, 0x00, 0x00, 0x13, 0x02]
    .concat([3, 2 + 8].concat([1, 1, 2, 2, 3, 3, 4, 4]))
    .concat([4, 2 + 8].concat([0xa, 0xb, 0xc, 0xd, 0xe, 0xf, 0, 1]))
    .concat([0xf7]);
var p = J.parse13(fake13);
assert((p.r >>> 0) === 0x11223344, "parse13 r (" + (p.r >>> 0).toString(16) + ")");
assert((p.unitAnswer >>> 0) === 0xabcdef01, "parse13 answer");
// Waveform packetisation: 600 columns -> 73 x 64-byte packets.
var pts = J.emptyWavePoints();
var wp = J.wavePackets(1, pts, false, true);
assert(wp.length === 73, "wave 73 packets (got " + wp.length + ")");
assert(wp[0][1] === 0x2c && wp[0][6] === 0x80, "wave header+flags");
wp.forEach(function(pk, i) {
    assert(pk.length === 64, "wave packet " + i + " length");
});
// Beatgrid round trips its byte count.
var beats = J.makeBeats(135.0, 10000, 0);
var bg = J.beatgridPackets(1, beats);
assert(bg[0][1] === 0x2f, "beatgrid type");
var cnt = bg[0][6] | (bg[0][7] << 8);
// Byte-exact against rekordbox's 0x2F (decoded, 277.97 s, deck 1):
// 305 beats -> 22 packets, beats 1-14 in packet 1, beat 15 opens
// packet 2.
var rb = [[1, 0x19], [2, 0x205], [3, 0x3f1], [4, 0x5dd]];
var rbBeats = [];
for (var bi = 0; bi < 305; bi++) {
    rbBeats.push({bar: (bi % 4) + 1, ms: bi < 4 ? rb[bi][1] : 0x19 + bi * 492});
}
var rbp = J.beatgridPackets(1, rbBeats);
assert(rbp.length === 22 && rbp[0][4] === 22 && rbp[0][6] === 0x31 && rbp[0][7] === 0x01,
    "beatgrid packet count");
assert(hex(rbp[0].slice(8, 20)) === "011900000205020003f10300", "beatgrid packet 1 beats");
assert(rbp[1][6] === 3 && (rbp[1][7] | (rbp[1][8] << 8)) === 0x19 + 14 * 492 &&
    rbp[0][60] === 2 && (rbp[0][61] | (rbp[0][62] << 8)) === 0x19 + 13 * 492,
    "beatgrid packet 2 starts at beat 15");
assert(cnt === beats.length, "beatgrid count (" + cnt + " vs " + beats.length + ")");
// Hot cue colours: rekordbox's 16 pad numbers, and the three the jog list writes differently.
J.HOTCUE_PAD_COLORS.forEach(function(c) {
    var jog = J.jogCueColor(c);
    assert(c === 34 ? jog === 32 : c === 39 ? jog === 38 : jog === c,
        "jog colour for pad " + c);
});
assert(J.hotCueColor(4, 0x123456) === 37, "loops stay orange");
assert(J.jogCueColor(37) === 36 && J.jogCueColor(62) === 62, "jog colours for loop orange and 62");
assert(J.HOTCUE_PAD_COLORS.indexOf(J.hotCueColor(0, 0x28E214)) >= 0, "green hot cue is a rekordbox colour");
assert(J.hotCueColor(0, 0x28E214) === 22, "green hot cue is 22");
[0x305AFF, 0xE62828, 0xC3AF04, 0xAA42FF, 0xFF127B, 0x10B176, 0xFF8800].forEach(function(rgb) {
    var c = J.hotCueColor(0, rgb);
    assert(J.HOTCUE_PAD_COLORS.indexOf(c) >= 0, "hot cue colour " + rgb.toString(16) + " -> " + c);
});
var hp = J.hotCuePackets(1, 60000, [{slot: 0, ms: 1000, color: 37}, {slot: 1, ms: 2000, color: 22}]);
assert(hp[0][6 + 4 + 1] === 36 && hp[0][6 + 4 + 6 + 1] === 22, "0x30 list writes the jog numbers");
// Status.
var st = J.statusPacket({deck: 2, master: true, trackLoaded: true, durationMs: 211201});
assert(st.length === 64 && st[0] === 0x20 && st[1] === 0x21, "status header");
assert((st[5] & 0x80) !== 0 && st[9] === 0xb4, "status master+loaded");
assert((st[5] & 0x30) === 0, "status sync off");
assert((J.statusPacket({deck: 1, sync: true, trackLoaded: true})[5] & 0x30) === 0x10, "status sync on");
var dk = function(deck, loaded, playing) {
    return {deck: deck, loaded: loaded, playing: playing};
};
assert(J.pickMaster(0, [dk(1, true, false), dk(2, true, true)]) === 2, "master: first playing");
assert(J.pickMaster(2, [dk(1, true, true), dk(2, true, true)]) === 2, "master: stays while playing");
assert(J.pickMaster(2, [dk(1, true, true), dk(2, true, false)], true) === 1, "master: passes when stopped");
assert(J.pickMaster(2, [dk(1, true, true), dk(2, true, false)], false) === 2, "master: picked paused deck stays");
assert(J.pickMaster(2, [dk(1, true, true), dk(2, false, false)], false) === 1, "master: passes when unloaded");
assert(J.pickMaster(2, [dk(1, true, false), dk(2, true, false)]) === 2, "master: stays when all stop");
assert(J.pickMaster(1, [dk(1, false, false), dk(2, false, false)]) === 0, "master: none loaded");
// Byte-exact against captured rekordbox FX screen SysEx (decoded3: name
// LOW CUT ECHO, beat 1, BPM 121.80; decoded: 127.10).
var fn = J.buildFxName("LOW CUT ECHO");
assert(hex(fn) === "f00040050000020000000a0028002600183d3a0564502a5440141a046913" +
    "0000000000000000000000000000000000000000000000f7", "fx name 0x0a " + hex(fn));
assert(hex(J.buildFxBeat("1")) === "f00040050000020000000b310000000000f7", "fx beat 0x0b");
assert(hex(J.buildFxBpm(127.1)) === "f00040050000020000000c000003010a060000f7", "fx bpm 127.10");
assert(hex(J.buildFxBpm(121.8)) === "f00040050000020000000c0000020f09040000f7", "fx bpm 121.80");
// 211201 ms = 3:31.201 -> 03 1f c9 00.
assert(st[15] === 0x03 && st[16] === 0x1f && st[17] === 0xc9 && st[18] === 0x00, "status length");
// Captured rekordbox frame: elapsed 0:09.388 = 00 09 84 01.
var se = J.statusPacket({deck: 1, elapsedMs: 9388});
assert(hex(se.slice(11, 15)) === "00098401", "status elapsed " + hex(se.slice(11, 15)));
// Byte-exact against captured rekordbox 0x30 / 0x2D (decoded4, deck 1,
// track 2:39.169, hot cues A/B at 3.063 s / 3.932 s).
var hc2 = J.hotCuePackets(1, 159169, [{slot: 0, ms: 3063}, {slot: 1, ms: 3932}]);
assert(hc2.length === 2 && hex(hc2[0]).indexOf("1030010002000227a900011600033f00011600" +
    "03a40300") === 0, "hotcue 0x30 " + hex(hc2[0]));
assert(hex(hc2[1]) === "103002000200" + "00".repeat(58), "hotcue 0x30 pkt2");
var ci = J.cueInfoPackets(1, 159169);
assert(hex(ci[0]) === "102d010001000227a9000a00" + "9e2f270100".repeat(10) + "0000",
    "cue info 0x2d " + hex(ci[0]));
// Cue/BPM/tempo encodings, checked against captured rekordbox frames.
var sc = J.statusPacket({deck: 1, cueMs: 9149, bpm: 126.6, ratePct: -1.06});
assert(sc[31] === 0xbd && sc[32] === 0x23 && sc[55] === 0xbd && sc[56] === 0x23 &&
    sc[58] === 0x01, "status cue");
assert(sc[21] === 0x7e && sc[22] === 0x60 && sc[23] === 0x96 && sc[24] === 0xff, "status bpm/tempo");
assert(sc[61] === 0x0d, "status tail aligned");
assert(J.statusPacket({deck: 1, paused: true})[2] === 0x1a &&
    J.statusPacket({deck: 1, paused: false})[2] === 0x18, "status paused flag");
// Loop, byte-exact against rekordbox (decoded4, deck 1, 138 BPM): a
// running 2-beat loop 9149-10019 ms, then a left 1/2-beat loop.
var lp = J.statusPacket({deck: 1, loop: {inMs: 9149, outMs: 10019, active: true, beats: 2}});
assert(lp[9] === 0xbc && lp[10] === 0x0d && hex(lp.slice(25, 31)) === "bd2300232700",
    "status loop on " + hex(lp.slice(9, 31)));
var lo = J.statusPacket({deck: 1, loop: {inMs: 27827, outMs: 28044, active: false, beats: 0.5}});
assert(lo[9] === 0xbc && lo[10] === 0x00 && hex(lo.slice(25, 31)) === "b36c808c6d00",
    "status loop off " + hex(lo.slice(9, 31)));
assert(J.loopSizeIndex(1 / 16) === 0x06 && J.loopSizeIndex(0.25) === 0x08 &&
    J.loopSizeIndex(0.5) === 0x0a && J.loopSizeIndex(512) === 0x15 &&
    J.loopSizeIndex(2.7) === 0x01, "loop size labels");
assert(J.statusPacket({deck: 1, loop: null})[9] === 0xb4, "status no loop");
assert(J.statusPacket({deck: 1, tempoRange: 0.06})[4] === 0x11 &&
    J.statusPacket({deck: 1, tempoRange: 0.10})[4] === 0x21 &&
    J.statusPacket({deck: 1, tempoRange: 0.16})[4] === 0x31 &&
    J.statusPacket({deck: 1, tempoRange: 1.00, ringLit: false})[4] === 0x40, "status tempo range");
assert(J.statusPacket({deck: 1, touched: true})[3] === 0x1a &&
    J.statusPacket({deck: 1})[3] === 0x0a, "status touched flag");
// eslint-disable-next-line no-console
console.log("self-test OK: k=" + J.K.toString(16) +
    ", wave=" + wp.length + " pkts, beatgrid=" + bg.length +
    " pkts (" + beats.length + " beats), status len=" + st.length);
