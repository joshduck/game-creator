use crate::motion::{Motion, patrol};
use std::cell::RefCell;
thread_local! {
    static MOVER:RefCell<Motion>=RefCell::new(Motion::default());
    static STATE:RefCell<[f64;5]>=const {RefCell::new([0.;5])};
}
#[unsafe(no_mangle)]
pub extern "C" fn spawn(x: f64, y: f64, width: i32) {
    MOVER.with_borrow_mut(|m| *m = Motion::spawn(x, y, width));
}
#[unsafe(no_mangle)]
pub extern "C" fn tile(key: i32, solid: bool) {
    MOVER.with_borrow_mut(|m| m.tile(key, solid));
}
#[unsafe(no_mangle)]
pub extern "C" fn move_to(x: f64, y: f64, vy: f64) {
    MOVER.with_borrow_mut(|m| {
        m.x = x;
        m.y = y;
        m.vy = vy
    });
}
#[unsafe(no_mangle)]
pub extern "C" fn advance(
    dx: i32,
    dy: i32,
    jump: bool,
    speed: f64,
    power: f64,
    flying: bool,
) -> *const f64 {
    MOVER.with_borrow_mut(|m| {
        let jumped = m.step(dx, dy, jump, speed, power, flying);
        STATE.with_borrow_mut(|state| {
            *state = [m.x, m.y, m.face as f64, m.vy, if jumped { 1. } else { 0. }];
            state.as_ptr()
        })
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn patrol_x(x: f64, speed: f64, r: f64, time: u32) -> f64 {
    patrol(x, speed, r, time)
}
