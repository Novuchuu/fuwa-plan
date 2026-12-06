//! Background sync helper. A Windows startup entry runs this only after the person turns background
//! sync on. It does not merge, does not open a socket, and does not replace the plan. While the
//! switch is on it leaves `pairing/inbox/wake`. While the switch is off it exits without writing.

fn main() {
    let Some(root) = fuwa_core::shared_folder() else { return };
    let _ = fuwa_core::share::leave_wake(&root);
}
