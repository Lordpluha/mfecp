import { CARD, type CardContract, testServer } from '@poc/testing'
import { exposeSvelte } from '../src/remote.server.js'
import Card from './Card.svelte'
import { SERVER_HTML } from './html.js'

testServer(exposeSvelte<CardContract>(Card, CARD), { serverHtml: SERVER_HTML })
