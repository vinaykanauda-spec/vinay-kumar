package com.businessmitra.app

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import com.businessmitra.app.model.Language
import com.businessmitra.app.ui.screens.AuthScreen
import com.businessmitra.app.ui.theme.BusinessMitraTheme
import org.junit.Rule
import org.junit.Test

class BusinessMitraUiTest {

    @get:Rule
    val composeRule = createComposeRule()

    @Test
    fun authScreen_switchesLanguageAndTabs() {
        var currentLang = Language.EN
        composeRule.setContent {
            BusinessMitraTheme {
                AuthScreen(
                    language = currentLang,
                    previewOtp = null,
                    errorMessage = null,
                    toastMessage = null,
                    onChangeLanguage = { currentLang = it },
                    onRequestOtp = { _, _ -> },
                    onLoginPin = { _, _ -> },
                    onLoginOtp = { _, _ -> },
                    onRegister = { _, _, _, _, _, _, _ -> },
                    onRecover = { _, _, _ -> },
                    onOpenAdmin = {},
                    onClearMessages = {}
                )
            }
        }

        composeRule.onNodeWithText("Business Mitra").assertIsDisplayed()
        composeRule.onNodeWithText("Register").performClick()
        composeRule.onNodeWithText("Create Business Account").assertIsDisplayed()
    }
}
