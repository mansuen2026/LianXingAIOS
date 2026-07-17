pub mod commands;

use std::{
    process::Child,
    sync::{Arc, Mutex},
};

#[derive(Default)]
pub struct WakeWordProcess {
    child: Arc<Mutex<Option<Child>>>,
}

impl WakeWordProcess {
    pub fn replace(&self, child: Child) -> Result<(), String> {
        self.stop()?;
        *self
            .child
            .lock()
            .map_err(|_| "Wake-word process lock failed.")? = Some(child);
        Ok(())
    }

    pub fn stop(&self) -> Result<(), String> {
        let mut guard = self
            .child
            .lock()
            .map_err(|_| "Wake-word process lock failed.")?;
        if let Some(mut child) = guard.take() {
            let _ = child.kill();
            let _ = child.wait();
        }
        Ok(())
    }
}

impl Drop for WakeWordProcess {
    fn drop(&mut self) {
        let _ = self.stop();
    }
}
