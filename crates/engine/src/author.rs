use crate::motion::{Follower, Motion, patrol};
use std::cell::RefCell;
thread_local! {
    static MOVER:RefCell<Motion>=RefCell::new(Motion::default());
    static STATE:RefCell<[f64;5]>=const {RefCell::new([0.;5])};
}
#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
#[cfg_attr(not(target_arch = "wasm32"), unsafe(export_name = "studio_spawn"))]
pub extern "C" fn spawn(x: f64, y: f64, width: i32) {
    MOVER.with_borrow_mut(|m| *m = Motion::spawn(x, y, width));
}
#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
#[cfg_attr(not(target_arch = "wasm32"), unsafe(export_name = "studio_tile"))]
pub extern "C" fn tile(key: i32, solid: bool) {
    MOVER.with_borrow_mut(|m| m.tile(key, solid));
}
#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
#[cfg_attr(not(target_arch = "wasm32"), unsafe(export_name = "studio_move_to"))]
pub extern "C" fn move_to(x: f64, y: f64, vy: f64) {
    MOVER.with_borrow_mut(|m| {
        m.x = x;
        m.y = y;
        m.vy = vy
    });
}
#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
#[cfg_attr(not(target_arch = "wasm32"), unsafe(export_name = "studio_advance"))]
pub extern "C" fn advance(
    dx: i32,
    dy: i32,
    jump: bool,
    speed: f64,
    power: f64,
    flying: bool,
) -> *const f64 {
    advance_axes(dx, dy, jump, speed, power, flying, speed)
}
#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
#[cfg_attr(
    not(target_arch = "wasm32"),
    unsafe(export_name = "studio_advance_axes")
)]
pub extern "C" fn advance_axes(
    dx: i32,
    dy: i32,
    jump: bool,
    speed: f64,
    power: f64,
    flying: bool,
    vertical_speed: f64,
) -> *const f64 {
    MOVER.with_borrow_mut(|m| {
        let jumped = m.step_axes(dx, dy, jump, [speed, vertical_speed], power, flying);
        STATE.with_borrow_mut(|state| {
            *state = [m.x, m.y, m.face as f64, m.vy, if jumped { 1. } else { 0. }];
            state.as_ptr()
        })
    })
}
#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
#[cfg_attr(not(target_arch = "wasm32"), unsafe(export_name = "studio_patrol_x"))]
pub extern "C" fn patrol_x(x: f64, speed: f64, r: f64, time: u32) -> f64 {
    patrol(x, speed, r, time)
}

#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
#[cfg_attr(
    not(target_arch = "wasm32"),
    unsafe(export_name = "studio_world_height")
)]
pub extern "C" fn world_height(height: i32) {
    MOVER.with_borrow_mut(|m| m.height = height.clamp(216, 10_000_000));
}
#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
#[cfg_attr(not(target_arch = "wasm32"), unsafe(export_name = "studio_tile_at"))]
pub extern "C" fn tile_at(column: i32, row: i32, solid: bool) {
    MOVER.with_borrow_mut(|m| m.tile_at(column, row, solid));
}

#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
#[cfg_attr(not(target_arch = "wasm32"), unsafe(export_name = "studio_pursue"))]
pub extern "C" fn pursue(
    x: f64,
    y: f64,
    vy: f64,
    w: f64,
    h: f64,
    speed: f64,
    fly: bool,
    top_down: bool,
) -> *const f64 {
    let mut follower = Follower {
        x,
        y,
        vy,
        width: w.clamp(1., 128.),
        height: h.clamp(1., 128.),
    };
    let obstacle = MOVER.with_borrow(|world| follower.step(world, speed, fly, top_down));
    STATE.with_borrow_mut(|state| {
        *state = [
            follower.x,
            follower.y,
            follower.vy,
            obstacle as u8 as f64,
            0.,
        ];
        state.as_ptr()
    })
}

#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
#[cfg_attr(not(target_arch = "wasm32"), unsafe(export_name = "studio_drift"))]
pub extern "C" fn drift(
    x: f64,
    y: f64,
    vx: f64,
    vy: f64,
    ax: f64,
    ay: f64,
    w: f64,
    h: f64,
    width: f64,
    height: f64,
    rule: u8,
) -> *const f64 {
    use crate::drift::{Axis, Edge};
    let edge = match rule {
        1 => Edge::Wrap,
        2 => Edge::Remove,
        3 => Edge::Stop,
        _ => Edge::Bounce,
    };
    let half = w.clamp(1., 128.) / 2.;
    let mut horizontal = Axis {
        position: x,
        velocity: vx,
        acceleration: ax,
        low: half,
        high: width.max(384.) - half,
    };
    let mut vertical = Axis {
        position: y,
        velocity: vy,
        acceleration: ay,
        low: h.clamp(1., 128.),
        high: height.max(216.),
    };
    let hit_x = horizontal.step(edge);
    let hit_y = vertical.step(edge);
    let hits = match hit_x {
        -1 => 1,
        1 => 2,
        _ => 0,
    } | match hit_y {
        -1 => 4,
        1 => 8,
        _ => 0,
    };
    STATE.with_borrow_mut(|state| {
        *state = [
            horizontal.position,
            vertical.position,
            horizontal.velocity,
            vertical.velocity,
            hits as f64,
        ];
        state.as_ptr()
    })
}

#[cfg(target_arch = "wasm32")]
#[unsafe(no_mangle)]
pub extern "C" fn set_gravity(acceleration: f64) {
    MOVER.with_borrow_mut(|m| m.gravity = acceleration.clamp(0., 7200.));
}

#[cfg(target_arch = "wasm32")]
#[unsafe(no_mangle)]
pub extern "C" fn grounded() -> bool {
    MOVER.with_borrow(|m| !m.airborne && m.vy == 0.)
}

#[cfg(target_arch = "wasm32")]
#[unsafe(no_mangle)]
pub extern "C" fn displace(
    x: f64,
    y: f64,
    vy: f64,
    width: f64,
    height: f64,
    dx: f64,
    dy: f64,
    gravity: bool,
    avoid_gaps: bool,
) -> *const f64 {
    let mut body = Follower {
        x,
        y,
        vy,
        width,
        height,
    };
    let obstacle = MOVER.with_borrow(|world| {
        body.displace(
            world,
            dx.clamp(-10., 10.),
            dy.clamp(-10., 10.),
            false,
            gravity,
            avoid_gaps,
        )
    });
    STATE.with_borrow_mut(|state| {
        *state = [body.x, body.y, body.vy, obstacle as u8 as f64, 0.];
        state.as_ptr()
    })
}

#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
pub extern "C" fn set_slide(enabled: bool) {
    MOVER.with_borrow_mut(|m| m.slide = enabled);
}

#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
pub extern "C" fn clear_tiles() {
    MOVER.with_borrow_mut(|m| m.clear_tiles());
}
#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
pub extern "C" fn clear_obstacles() {
    MOVER.with_borrow_mut(|m| m.obstacles.clear());
}
#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
pub extern "C" fn obstacle_axis(first: bool, x: f64, y: f64, min: f64, max: f64) {
    MOVER.with_borrow_mut(|m| {
        if first {
            m.obstacles.push(Vec::with_capacity(8));
        }
        if let Some(axes) = m.obstacles.last_mut() {
            axes.push([x, y, min, max]);
        }
    });
}

#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
#[cfg_attr(
    not(target_arch = "wasm32"),
    unsafe(export_name = "studio_player_scale")
)]
pub extern "C" fn player_scale(scale: f64) {
    MOVER.with_borrow_mut(|m| m.player_scale = scale.clamp(0.1, 8.));
}
