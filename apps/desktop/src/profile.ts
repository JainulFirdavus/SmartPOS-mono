import path from 'node:path'
import { app } from 'electron'

/**
 * SMARTPOS_PROFILE=<folder> keeps this copy's settings and sign-in in its own folder, so one computer can run
 * several Smart POS screens (e.g. a POS and a kitchen display) or a test profile. Must run before anything reads settings.
 */
const profile = process.env.SMARTPOS_PROFILE
if (profile) app.setPath('userData', path.resolve(profile))
