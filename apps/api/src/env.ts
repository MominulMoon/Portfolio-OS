import dns from 'node:dns'
import path from 'node:path'
import dotenv from 'dotenv'

dns.setDefaultResultOrder('ipv4first')
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') })
dotenv.config()
