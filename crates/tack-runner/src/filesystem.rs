use std::{fs, path::Path};

use crate::RunnerError;
use crate::error::IoKind;

/// Filesystem boundary for local runner state: the runtime prepares its state folder through
/// this seam, so a test can stand in for the disk.
pub trait RunnerFilesystem: Send + Sync {
    fn prepare_state_dir(&self, path: &Path) -> Result<(), RunnerError>;
}

#[derive(Debug, Default)]
pub struct LocalFilesystem;

impl RunnerFilesystem for LocalFilesystem {
    fn prepare_state_dir(&self, path: &Path) -> Result<(), RunnerError> {
        fs::create_dir_all(path).map_err(|failure| RunnerError::Filesystem(IoKind(failure.kind())))
    }
}
