// A made-up canal quarter (stand-in for Enetia until the real map comes from the PC): '.' street, '#' houses, '~' canal,
// '=' bridges (street over water). 60 x 40 tiles.
var W = 60, H = 40;
function grid() {
    var g = [];
    for (var y = 0; y < H; y++) {
        var row = '';
        for (var x = 0; x < W; x++) {
            var c = '.';
            if (x === 0 || y === 0 || x === W - 1 || y === H - 1) { c = '#'; }
            else if ((y >= 12 && y <= 14) || (x >= 28 && x <= 30) || (y >= 28 && y <= 29 && x > 30)) { c = '~'; }     // the canals
            else if ((x % 12 >= 3 && x % 12 <= 7) && (y % 10 >= 2 && y % 10 <= 5) && !(y >= 11 && y <= 15)) { c = '#'; } // houses
            if (c === '~' && ((x >= 10 && x <= 11) || (x >= 45 && x <= 46) || (y >= 5 && y <= 6) || (y >= 21 && y <= 22) || (y >= 34 && y <= 35) || (x === 40))) { c = '.'; } // bridges
            row += c;
        }
        g.push(row);
    }
    return g;
}
module.exports = {
    W: W, H: H, grid: grid, start: [20, 20],
    lamps: [[9, 9], [33, 9], [20, 18], [44, 24], [15, 33], [52, 16]]
};
