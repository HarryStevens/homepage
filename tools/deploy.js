import { transferPlan } from './transfer.js'
import { transfer } from './sftp.js'
const { BLUEHOST_PATH, GITHUB_SHA } = process.env
transfer(transferPlan('dist', BLUEHOST_PATH, GITHUB_SHA), 'dist')
