"""What services raise when a request can't be carried out."""


class NotFound(Exception):
    def __init__(self, kind: str) -> None:
        super().__init__(f"This {kind} doesn't exist. It may have been deleted.")


class InvalidFields(Exception):
    """Bad input, with a message for each field."""

    def __init__(self, fields: dict[str, str]) -> None:
        super().__init__("Check the highlighted fields.")
        self.fields = fields
