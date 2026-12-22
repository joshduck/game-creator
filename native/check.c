#include "GameStudio.h"
#include <math.h>
#include <stddef.h>
#include <assert.h>

int main(void) {
    studio_spawn(40, 80, 384);
    studio_tile(2 * 16 + 10, false);
    const double *state = NULL;
    for (int i = 0; i < 60; i++) {
        state = studio_advance(0, 0, false, 120, 300, false);
    }
    assert(state[0] == 40 && state[1] == 160);
    state = studio_advance(1, 0, true, 120, 300, false);
    assert(fabs(state[0]-42.0)<1e-9 && state[1] < 160 && state[4] == 1);
    studio_move_to(200, 100, 0);
    state = studio_advance(-1, 1, false, 120, 300, true);
    assert(state[0] == 198 && state[1] == 102 && state[2] == -1);
    assert(studio_patrol_x(100, 30, 10, 20) == 110);
    studio_spawn(40, 270, 768);
    studio_world_height(432);
    studio_tile_at(2, 24, false);
    for (int i = 0; i < 60; i++)
        state = studio_advance(0, 0, false, 120, 300, false);
    assert(state[1] == 384);
    state = studio_pursue(10, 384, 0, 14, 18, 120, true, false);
    assert(state[0] == 12 && state[1] == 384 && state[2] == 0);
    state = studio_drift(375, 215, 120, 120, 0, 0, 16, 16, 384, 216, 0);
    assert(state[0] == 375 && state[1] == 215 && state[2] == -120 && state[3] == -120 && state[4] == 10);
    return 0;
}
