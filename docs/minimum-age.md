# Minimum age

With an age set, everybody making an account gives a birth date first, and the server decides. Somebody too young gets no
account, and nothing they entered is kept.

## Switching it

- `COLDWAKE__ACCOUNTS__MINIMUM_AGE`: a number, `0` to ask nobody, or `site`, `0` here by default.

`site` hands them to staff: see [site settings](site-settings.md). At `0` nothing is asked, shown or looked up.

## How it works

`apps/users/signup_form.py` judges the birth date on every signup, a provider's included. An account made any other way, by staff or
a command of yours, opens nothing but the question at `/auth/age` until it is answered (`apps/users/age_gate.py`).

- **Kept of somebody old enough**: the day of the check and the age it was checked against, on the account. Never the
  birth date: the two say all the project asks, since somebody 13 or older three years ago is 16 or older now.
- **Too young**: no account, no mail, and one `accounts.too_young` line to count, with nothing about them. The browser keeps a note for a day, so another date isn't tried right away. Clearing it, or another device, gets around it:
  it stops a second thought, not somebody determined.
- **Which day it is** goes by their device's time zone. With none sent, a birthday counts once it has come everywhere.
  Born on 29 February, they are a year older on 1 March in other years.

Staff and superusers are never asked, counted or deleted by any of this, so a mistyped year can't cost a project its only
admin. Somebody who stops being staff is as they were before: asked at once if they owed an answer, else only when staff
ask.

## People who already have an account

Setting or raising the age asks nobody who has an account. The admin's **Settings** page then says how many accounts
don't show that age, and staff pick the day to ask from. Until it, those people see a notice. From it on, their
account opens only once they answer, and answering too young deletes the account and everything in it. Give them weeks, and
write to them first.

## Asking for more than an age

A project that needs a parent's consent, or another age in some countries, decides it in one place:

```python
# apps/users/age.py
def refusal(birth_date, limit, time_zone):
    """Why "YYYY-MM-DD" doesn't give them an account under `limit`, as (message, code), or None."""
```

## Watch out for

- A birth date is what somebody types. It isn't proof, and no law that asks for proof is met by it.
- The question never names the age, so nobody is told what to type.
- Support signed in as somebody isn't asked, and can't answer for them.
- Which age applies, and what else a children's law asks of you, needs a lawyer.
