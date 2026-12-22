#ifndef GAME_STUDIO_H
#define GAME_STUDIO_H
#include <stdbool.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

// Call from one simulation thread. Spawn resets its motion and tile map.
void studio_spawn(double x, double y, int32_t width);
void studio_tile(int32_t key, bool solid);
void studio_world_height(int32_t height);
void studio_tile_at(int32_t column, int32_t row, bool solid);
void studio_move_to(double x, double y, double vertical_velocity);
// The five doubles are x, y, facing, vertical velocity and jumped (0 or 1).
// Copy them before the next call. Rust owns the returned memory.
const double *studio_advance(int32_t dx, int32_t dy, bool jump,
                             double speed, double power, bool flying);
// Read x, y, falling velocity and obstacle (0 clear, 1 wall, 2 edge) before the next call.
const double *studio_pursue(double x, double y, double vy, double width, double height,
                            double speed, bool fly, bool top_down);
// Free motion. Rule: 0 bounce, 1 wrap, 2 remove, 3 stop. Read x, y, vx, vy,
// and hit bits (left 1, right 2, top 4, bottom 8) before the next call.
const double *studio_drift(double x, double y, double vx, double vy, double ax, double ay,
                           double w, double h, double width, double height, uint8_t rule);
double studio_patrol_x(double x, double speed, double radius, uint32_t time);

#ifdef __cplusplus
}
#endif
#endif
