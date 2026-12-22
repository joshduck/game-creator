use super::World;
use std::cell::RefCell;

thread_local! {
    static SIM: RefCell<World> = RefCell::new(World::new(0,false));
    static FRAME: RefCell<Vec<i32>> = const {RefCell::new(Vec::new())};
}

#[unsafe(no_mangle)]
pub extern "C" fn reset(count: u32, crowded: bool) {
    SIM.with_borrow_mut(|world| *world = World::new(count as usize, crowded))
}
#[unsafe(no_mangle)]
pub extern "C" fn tick(direction: i32, jump: bool) {
    SIM.with_borrow_mut(|world| world.tick(direction, jump))
}
#[unsafe(no_mangle)]
pub extern "C" fn seek(position: f64) {
    SIM.with_borrow_mut(|world| world.seek(position))
}
#[unsafe(no_mangle)]
pub extern "C" fn frame() -> *const i32 {
    FRAME.with_borrow_mut(|out| {
        SIM.with_borrow(|world| world.snapshot(out));
        out.as_ptr()
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn length() -> usize {
    FRAME.with_borrow(Vec::len)
}
