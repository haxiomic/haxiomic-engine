import { test, expect } from '@playwright/test'

/*
 * DevUI's sliders when their range changes after they're made (dev/DevUI.ts): a step that wasn't given follows
 * the range, as it does for a slider made with that range; a step that was given is kept.
 */

const KEYS = ['plain', 'stepped', 'steppedLater', 'made']

async function open(page) {
    await page.goto('/tests/dev-ui-range.html')
    await page.waitForFunction(() => window.ready === true)
}
const value = (page, key) => page.evaluate(k => window.values[k], key)
const step = (page, key) => page.evaluate(k => window.controllers[k]._step, key)
const set = (page, key, v) => page.evaluate(([k, v]) => { window.controllers[k].setValue(v) }, [key, v])
/** the range changed on the live slider, as code changes it */
const narrow = (page, key) => page.evaluate(k => { window.controllers[k].min(0.001).max(0.002) }, key)
const row = (page, key) => page.locator('.lil-gui .controller.number').nth(KEYS.indexOf(key))

test('a slider made 0 to 100 and narrowed to 0.001 to 0.002 steps by its new range, as one made with it does', async ({ page }) => {
    await open(page)
    expect(await step(page, 'plain')).toBeCloseTo(0.1, 12)
    await narrow(page, 'plain')
    expect(await step(page, 'plain')).toBe(await step(page, 'made'))
    expect(await step(page, 'plain')).toBeCloseTo(0.000001, 12)
})

test('narrowed, it lands between its ends: clicked, wheeled and stepped with the arrow keys', async ({ page }) => {
    await open(page)
    await narrow(page, 'plain')

    // a click 37% along its slider
    const slider = (await row(page, 'plain').locator('.slider').boundingBox())
    await page.mouse.click(slider.x + slider.width * 0.37, slider.y + slider.height / 2)
    const clicked = await value(page, 'plain')
    expect(clicked).toBeGreaterThan(0.0013)
    expect(clicked).toBeLessThan(0.0014)

    // the wheel over its slider: a part of the range, not a jump to its end
    await set(page, 'plain', 0.0015)
    await page.mouse.move(slider.x + slider.width / 2, slider.y + slider.height / 2)
    await page.mouse.wheel(0, -100)
    const wheeled = await value(page, 'plain')
    expect(wheeled).toBeGreaterThan(0.0015)
    expect(wheeled).toBeLessThan(0.002)

    // an arrow key in its field: lil-gui's ten steps
    await set(page, 'plain', 0.0015)
    await row(page, 'plain').locator('input').focus()
    await page.keyboard.press('ArrowUp')
    expect(await value(page, 'plain')).toBeCloseTo(0.00151, 9)
})

test('narrowed, a value typed into its field is kept as typed', async ({ page }) => {
    await open(page)
    await narrow(page, 'plain')
    const input = row(page, 'plain').locator('input')
    for (const text of ['0.00137', '1.37e-3']) {
        await set(page, 'plain', 0.0015)
        await input.fill(text)
        await input.press('Enter')
        expect(await value(page, 'plain'), text).toBe(0.00137)
    }
})

test('a step that was given is kept when the range changes: add()\'s, and step()\'s', async ({ page }) => {
    await open(page)
    await narrow(page, 'stepped')
    await narrow(page, 'steppedLater')
    expect(await step(page, 'stepped')).toBe(0.1)
    expect(await step(page, 'steppedLater')).toBe(0.25)
})
