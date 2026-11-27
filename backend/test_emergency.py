
import unittest

from app import is_emergency


class EmergencyDetectionTests(unittest.TestCase):

    def test_english_emergency(self):
        self.assertTrue(
            is_emergency(
                "I have severe chest pain",
                "English"
            )
        )

    def test_tamil_emergency(self):
        self.assertTrue(
            is_emergency(
                "எனக்கு நெஞ்சு வலி",
                "Tamil"
            )
        )

    def test_hindi_emergency(self):
        self.assertTrue(
            is_emergency(
                "सीने में तेज दर्द",
                "Hindi"
            )
        )

    def test_malayalam_emergency(self):
        self.assertTrue(
            is_emergency(
                "നെഞ്ചുവേദന",
                "Malayalam"
            )
        )

    def test_normal_educational_question(self):
        self.assertFalse(
            is_emergency(
                "What is diabetes?",
                "English"
            )
        )

    def test_unrelated_question(self):
        self.assertFalse(
            is_emergency(
                "Explain healthy eating habits",
                "English"
            )
        )

    def test_invalid_input(self):
        self.assertFalse(
            is_emergency(None, "English")
        )
    def test_educational_chest_pain_question(self):
        self.assertFalse(
            is_emergency(
                "What are common causes of chest pain?",
                "English"
            )
        )

    def test_educational_breathing_question(self):
        self.assertFalse(
            is_emergency(
                "Explain difficulty breathing in simple English",
                "English"
            )
        )
    def test_another_person_emergency(self):
        self.assertTrue(
            is_emergency(
                "My father is unconscious",
                "English"
            )
        )

    def test_not_responding_emergency(self):
        self.assertTrue(
            is_emergency(
                "My friend is not responding",
                "English"
            )
        )
if __name__ == "__main__":
    unittest.main(verbosity=2)
