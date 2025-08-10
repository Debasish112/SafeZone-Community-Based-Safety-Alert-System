// src/components/AuthPanel.js
import React from 'react';
import { useAppContext } from '../App';

const AuthPanel = () => {
    const { isLogin, setIsLogin, authForm, setAuthForm, handleAuth, error } = useAppContext();

    return (
        <div className="space-y-4">
            <h2 className="text-xl font-bold text-gray-800 text-center">{isLogin ? 'Login' : 'Register'}</h2>
            <form onSubmit={handleAuth} className="space-y-4">
                {!isLogin && (
                    <input
                        type="text"
                        placeholder="Username"
                        value={authForm.username}
                        onChange={(e) => setAuthForm({ ...authForm, username: e.target.value })}
                        className="w-full p-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-red-500"
                        required={!isLogin}
                    />
                )}
                <input
                    type="email"
                    placeholder="Email"
                    value={authForm.email}
                    onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                    className="w-full p-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-red-500"
                    required
                />
                <input
                    type="password"
                    placeholder="Password"
                    value={authForm.password}
                    onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                    className="w-full p-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-red-500"
                    required
                />
                <button type="submit" className="w-full p-3 bg-red-500 text-white font-semibold rounded-lg shadow-md hover:bg-red-600 transition-colors">
                    {isLogin ? 'Login' : 'Register'}
                </button>
            </form>
            <button
                onClick={() => setIsLogin(!isLogin)}
                className="w-full text-red-500 hover:text-red-700 transition-colors"
            >
                {isLogin ? 'Don\'t have an account? Register' : 'Already have an account? Login'}
            </button>
        </div>
    );
};

export default AuthPanel;
